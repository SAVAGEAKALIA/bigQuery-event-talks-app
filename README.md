# BigQuery Event & Release Notes Explorer

A beautiful, high-performance web explorer for tracking and sharing Google Cloud BigQuery release notes. It aggregates, parses, and formats the official RSS/Atom feed from Google Cloud into a reactive, glassmorphic dashboard.

---

## 🚀 Features

- **Real-Time Atom Parsing**: Automatically fetches the official GCP BigQuery release notes feed and categorizes entries (e.g., **Feature**, **Change**, **Deprecation**, **General**) using regular expression parsing.
- **Smart Memory Caching**: Features a 5-minute memory cache to prevent rate-limiting and minimize network latency. Gracefully falls back to cached data if Google Cloud's servers are unreachable.
- **Dynamic Search & Filtering**: Client-side, debounced search combined with active category selectors enables instant filtering of release dates, content, and titles.
- **Twitter/X Share Integration**: Compose and share release updates directly from the dashboard. The modal automatically trims text content to ensure the 280-character limit is respected (properly counting URLs as 23 characters).
- **Modern Glassmorphic UI**: High-fidelity dark-themed interface built on Vanilla CSS featuring visual animations, a starfield background, and responsive layouts.

---

## 🛠️ Tech Stack

- **Backend**: Python 3, Flask, Requests, XML ElementTree
- **Frontend**: HTML5, Vanilla JavaScript (ES6+), Vanilla CSS (Custom Properties)

---

## 📦 Getting Started

### Prerequisites

Make sure you have **Python 3.8+** installed.

### Setup and Installation

1. **Clone the Repository**
   ```bash
   git clone git@github.com:SAVAGEAKALIA/bigQuery-event-talks-app.git
   cd bigQuery-event-talks-app
   ```

2. **Create a Virtual Environment (Recommended)**
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Install Dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Run the Application**
   ```bash
   python app.py
   ```
   By default, the server will start at `http://localhost:5000`.

---

## 📁 Directory Structure

```text
├── app.py                 # Flask server, feed caching, and parsing logic
├── requirements.txt       # Python package dependencies
├── templates/
│   └── index.html         # Main dashboard template
└── static/
    ├── css/
    │   └── styles.css     # Glassmorphic layout styling
    └── js/
        └── app.js         # Reactive UI, search, filtering, and Twitter modal
```

---

## 🛡️ License

This project is open-source and available under the [MIT License](LICENSE).
