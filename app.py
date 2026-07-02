import re
import time
import requests
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_DURATION = 300  # 5 minutes in seconds

cache = {
    "data": None,
    "last_fetched": 0
}

def parse_feed(xml_data):
    try:
        root = ET.fromstring(xml_data)
    except ET.ParseError as e:
        print("XML Parse Error:", e)
        return []

    # Atom Feed Namespace
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    entries = []

    for entry_elem in root.findall('atom:entry', ns):
        title_elem = entry_elem.find('atom:title', ns)
        updated_elem = entry_elem.find('atom:updated', ns)
        link_elem = entry_elem.find('atom:link[@rel="alternate"]', ns)
        if link_elem is None:
            link_elem = entry_elem.find('atom:link', ns)
        content_elem = entry_elem.find('atom:content', ns)

        title = title_elem.text if title_elem is not None else "Unknown Date"
        updated = updated_elem.text if updated_elem is not None else ""
        link = link_elem.attrib.get('href', '') if link_elem is not None else ""
        content = content_elem.text if content_elem is not None else ""

        # Parse updates within content
        updates = []
        if content:
            # Split by <h3> heading tags
            parts = re.split(r'(<h3>.*?</h3>)', content)
            current_type = "General"
            for part in parts:
                part = part.strip()
                if not part:
                    continue
                if part.startswith('<h3>') and part.endswith('</h3>'):
                    current_type = part[4:-5].strip()
                else:
                    # Strip HTML tags to get clean plain text
                    plain_text = re.sub(r'<[^>]+>', '', part)
                    plain_text = re.sub(r'\s+', ' ', plain_text).strip()
                    
                    updates.append({
                        "type": current_type,
                        "html": part,
                        "text": plain_text
                    })
        else:
            updates.append({
                "type": "General",
                "html": "",
                "text": ""
            })

        entries.append({
            "date": title,
            "updated": updated,
            "link": link,
            "updates": updates
        })

    return entries

def fetch_and_cache(force=False):
    now = time.time()
    if force or not cache["data"] or (now - cache["last_fetched"] > CACHE_DURATION):
        try:
            # Fetch XML feed with a timeout
            response = requests.get(FEED_URL, timeout=10)
            response.raise_for_status()
            parsed = parse_feed(response.content)
            if parsed:
                cache["data"] = parsed
                cache["last_fetched"] = now
                return parsed, "success", None
            else:
                return cache["data"] or [], "parse_error", "Failed to parse release notes XML."
        except Exception as e:
            error_msg = str(e)
            # If we have cached data, return it with a warning status
            if cache["data"]:
                return cache["data"], "cache_fallback", f"Failed to fetch fresh feed ({error_msg}). Showing cached version."
            return [], "fetch_error", f"Failed to fetch feed: {error_msg}"
    return cache["data"], "cached", None

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    data, status, error = fetch_and_cache(force=force_refresh)
    return jsonify({
        "status": status,
        "error": error,
        "last_fetched": cache["last_fetched"],
        "data": data
    })

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
