#  Healed — AI-Powered Healthcare Management System

**Connecting healthcare with artificial intelligence.**

Healed is a full-stack, AI-powered healthcare management platform designed to simplify patient care, appointment scheduling and medical record management through intelligent automation and conversational AI.

##  Key Features

###  AI Voice Agent
- Natural language and voice-based interactions.
- Intelligent doctor recommendations based on specialization.
- Real-time appointment availability checking.
- Conversational appointment booking.
- Context-aware conversations using LangGraph.
- Speech-to-text and text-to-speech integration.

###  Patient Portal
- Personalized patient dashboard.
- Online appointment booking.
- Digital medical records.
- Interactive health data visualization.
- AI-powered appointment assistance.

###  Doctor Portal
- Patient information management.
- Appointment management.
- Schedule approval and availability management.
- Patient health history and consultation records.
- Specialization-based medical records.

###  Admin Portal
- Centralized healthcare management dashboard.
- Patient and doctor management.
- Doctor schedule allocation.
- Appointment administration.
- Healthcare operational insights.

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite, JavaScript, HTML5, CSS3 |
| Backend | Python, FastAPI, Uvicorn |
| Database | MySQL, SQL |
| Generative AI | Groq, LLMs |
| Agentic AI | LangChain, LangGraph, Tool Calling |
| Voice AI | Speech-to-Text, Text-to-Speech |
| API Integration | REST APIs, Axios |
| Authentication | JWT, Role-Based Access Control |
| Libraries | Pydantic, MySQL Connector |
| Deployment | Railway |
| Version Control | Git, GitHub |

##  AI Agent Architecture

```text
Patient Voice / Text Input
           ↓
     Speech-to-Text
      (Voice Input)
           ↓
    LangGraph AI Agent
           ↕
       Groq LLM
           ↓
       Tool Calling
           ↓
 ┌─────────────────────────┐
 │ Search Doctors          │
 │ Check Available Dates   │
 │ Check Available Slots   │
 │ Book Appointments       │
 └─────────────────────────┘
           ↓
    FastAPI + MySQL
           ↓
      AI Response
           ↓
     Text-to-Speech
```

##  System Architecture

```text
       React Frontend
              ↓
         REST APIs
              ↓
       FastAPI Backend
          ↙       ↘
   MySQL Database  AI Agent
                       ↓
               LangGraph + Groq
```

##  Security

- Role-based access for patients, doctors and administrators.
- Protected API endpoints.
- Authentication and authorization.
- Patient-specific data access.
- Appointment validation and conflict prevention.

## ⚙️ Getting Started

### Prerequisites

- Python
- Node.js and npm
- MySQL
- Groq API Key

### Backend Setup

```bash
pip install -r requirements.txt
uvicorn main:app --reload
```

### Frontend Setup

```bash
npm install
npm run dev
```

### Environment Configuration

Configure the database credentials, authentication secret and Groq API key in your backend environment variables.

Never commit sensitive credentials or `.env` files to GitHub.

##  Deployment

Healed is deployed as a full-stack healthcare application with integrated AI-powered services.

**Live Demo:** [Add deployed website URL]

##  Screenshots

- Patient Dashboard
- Doctor Dashboard
- Admin Dashboard
- AI Voice Agent
- Appointment Booking

##  Project Objectives

- Simplify healthcare accessibility through technology.
- Reduce manual appointment scheduling.
- Enable intelligent conversational healthcare interactions.
- Centralize patient and clinical information.
- Demonstrate real-world applications of Agentic AI in healthcare.

## Future Enhancements

- Multilingual AI voice assistance.
- Wearable device integration.
- Advanced healthcare analytics.
- AI-powered medical document retrieval.
- Personalized healthcare insights.

##  Developer

**Olivia Mercy Francina J**

B.Tech — Artificial Intelligence & Data Science

Passionate about Artificial Intelligence, Generative AI, Agentic AI and building intelligent real-world applications.

---

If you find this project interesting, consider starring this repository.

**Healed — Technology meets compassionate care.**

*This project is an educational healthcare technology application and is not a substitute for professional medical advice.*
