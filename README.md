# 🕉️ KumbhConnect
### AI-Powered Multilingual Pilgrim Assistance Platform

KumbhConnect is a multilingual, AI-powered pilgrim assistance platform designed to support pilgrims attending the Nashik–Trimbakeshwar Mahakumbh 2026. The platform aims to enhance the pilgrim experience through accessible information, crowd and route visualization, AI-driven assistance, rumour reporting, and alerts.

Developed as a **PBL / Minor Project** with a focus on the Agents track, KumbhConnect combines web technologies and AI services to address challenges faced by pilgrims during large-scale religious gatherings.

---

## ✨ Key Features

### 🗺️ Crowd & Routes
- Interactive map powered by Leaflet.
- Visualization of crowd information and pilgrim locations.
- Destination details and route-related assistance.
- Multilingual interface supporting English, Hindi, and Marathi.

### 🤖 Ask KumbhConnect
- AI-powered conversational pilgrim assistance using the Gemini API.
- Multilingual responses.
- Browser-based text-to-speech support.
- Marathi text-to-speech integration using Sarvam AI.

### 🔎 Verify / Rumours
- Pilgrims can submit potentially misleading information for verification.
- Reference-based status tracking.
- Authority dashboard for reviewing reported rumours.
- Verification statuses including Pending Review, Verified, and False.

### 🚨 Alerts
- Dedicated alerts interface for pilgrim assistance.
- Multilingual alert presentation.
- Refreshable alert information.

### 🔐 Authority Dashboard
- Session-based authority login.
- Dedicated dashboard for reviewing and managing submitted reports.

### 🌐 Multilingual Interface
- English
- हिंदी (Hindi)
- मराठी (Marathi)

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| HTML5 | Frontend structure |
| CSS3 | Styling and responsive interface |
| JavaScript | Frontend interactions |
| Node.js | Backend runtime |
| Express.js | Server and API endpoints |
| SQLite | Database |
| Gemini API | AI-powered assistance |
| Sarvam AI | Marathi text-to-speech |
| Leaflet | Interactive maps |
| Git & GitHub | Version control and source code management |

---

## 🏗️ Project Architecture

KumbhConnect follows a frontend-backend architecture.

- **Frontend:** HTML, CSS, and JavaScript pages for pilgrim-facing features and authority dashboards.
- **Backend:** Node.js and Express.js for API endpoints and server-side functionality.
- **Database:** SQLite for data persistence.
- **AI Services:** Gemini API for conversational assistance and Sarvam AI for Marathi text-to-speech.
- **Mapping:** Leaflet for interactive geographical visualization.

---

## 🚀 Getting Started

### Prerequisites
- Node.js
- npm
- Git

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/divyabibhuti04/KumbhConnect.git
   ```

2. Navigate to the project directory:

   ```bash
   cd KumbhConnect
   ```

3. Install dependencies:

   ```bash
   npm install
   ```

4. Configure the required API credentials in a local `.env` file. Refer to the environment variable names used in the project source code.

5. Start the application:

   ```bash
   npm start
   ```

6. Open the local address displayed by the server in your browser.

> Do not commit `.env` files, API keys, database files, or sensitive credentials to GitHub.

---

## 🎯 Project Objective

The objective of KumbhConnect is to explore how AI, multilingual technology, and digital assistance can contribute to a more accessible and informed pilgrim experience during large-scale religious gatherings.

---

## 🔮 Future Scope

- Integration of reliable real-time crowd data.
- Enhanced route guidance and crowd-aware navigation.
- Improved voice-based multilingual interaction.
- Expanded verified information and emergency assistance.
- Deployment as a publicly accessible platform.

---

## 👩‍💻 Developer

**Divya Bibhuti**

B.Tech Computer Engineering  
K. J. Somaiya Institute of Technology

Project: KumbhConnect  
Domain: AI / Agentic AI / Smart Pilgrim Assistance

---

## 📌 Note

Certain crowd information, alerts, and verification workflows may operate using demonstration data or prototype functionality. Availability of real-time services depends on the integration of appropriate data sources and deployment configuration.

---

⭐ If you find this project interesting, feel free to explore the repository.
