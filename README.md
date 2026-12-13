# RAG Chatbot (Angular + FastAPI + Groq + ChromaDB)

## Backend (Python 3.10+)
    cd backend
    python -m venv .venv
    source .venv/bin/activate      # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    cp .env.example .env           # Windows: copy .env.example .env
    # add your key from console.groq.com to .env
    uvicorn main:app --reload

API docs: http://localhost:8000/docs

## Frontend (recent Node LTS and Angular CLI)
From the project root:

    npm install -g @angular/cli
    ng new chat-ui --style=css --ssr=false
    cp -r frontend/src/. chat-ui/src/   # Windows: xcopy /E /Y frontend\src chat-ui\src
    cd chat-ui
    ng serve

Open http://localhost:4200

## How RAG works here
1. Upload: text is extracted and split into 800-character chunks with 150 overlap.
2. ChromaDB embeds each chunk and stores it on disk.
3. Question: the 4 closest chunks are retrieved.
4. Groq answers using those chunks, and the UI shows them.

## Limits
No login and no per-user separation. Run it locally only.
