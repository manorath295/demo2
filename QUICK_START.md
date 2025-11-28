# 🚀 Quick Start - Run This Project

## ⚡ Fast Setup (5 Commands)

```bash
# 1. Create Python environment
python -m venv venv
venv\Scripts\activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure .env (edit with your credentials)
code .env

# 4. Load dataset & generate embeddings
python load_fashion_dataset_csv_only.py
python generate_embeddings.py

# 5. Run frontend
npm run dev
```

**Open:** http://localhost:3000

**Test:** "I want to buy red tshirt"

---

## 📋 Prerequisites

- ✅ Python 3.8+ installed
- ✅ Node.js 18+ installed
- ✅ Neo4j running (localhost:7687)
- ✅ Kaggle account (for dataset)

---

## 🔧 Detailed Steps

### 1. Python Setup

```bash
# Create virtual environment
python -m venv venv

# Activate (Windows)
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

### 2. Configure .env

Edit `.env` file:

```env
# Neo4j
NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=your_password

# Kaggle (get from kaggle.json)
KAGGLE_USERNAME=your_username
KAGGLE_KEY=your_api_key

# Google AI (for chat)
GOOGLE_GENERATIVE_AI_API_KEY=your_key
```

### 3. Load Data

```bash
# Make sure Neo4j is running
neo4j start

# Load 2000 products (~5 min)
python load_fashion_dataset_csv_only.py

# Generate embeddings (~10 min)
python generate_embeddings.py
```

### 4. Run Frontend

```bash
# Install Node packages (if not done)
npm install

# Start dev server
npm run dev
```

### 5. Test

Open http://localhost:3000

Try:
- "I want to buy red tshirt"
- "Show me blue dresses"
- "Find summer clothes"

---

## ✅ Verification

Check if everything works:

```bash
# Test Python search
python -c "
from backend.tools.fashion_search import search_fashion_products
import asyncio
result = asyncio.run(search_fashion_products('red tshirt'))
print(f'Found {result[\"count\"]} products')
"

# Test API route
curl -X POST http://localhost:3000/api/fashion-search \
  -H "Content-Type: application/json" \
  -d "{\"query\":\"red tshirt\",\"limit\":5}"
```

---

## 🎯 Project Structure

```
e:\sales-ai-agent1\
├── venv\                    ← Python virtual environment
├── .env                     ← Your credentials
├── requirements.txt         ← Python dependencies
│
├── app\
│   ├── api\
│   │   ├── chat\           ← Chat API (Vercel AI SDK)
│   │   └── fashion-search\ ← Fashion search API
│   └── page.tsx            ← Main page
│
├── backend\
│   └── tools\
│       ├── fashion_search.py    ← Search functions
│       └── search_wrapper.py    ← CLI wrapper
│
├── components\
│   ├── FashionProductCard.tsx   ← Product cards
│   └── ProductDetailsModal.tsx  ← Details modal
│
├── load_fashion_dataset_csv_only.py  ← Load data
└── generate_embeddings.py             ← Generate embeddings
```

---

## 🐛 Troubleshooting

**Python module not found:**
```bash
venv\Scripts\activate
pip install -r requirements.txt
```

**Neo4j connection failed:**
```bash
neo4j status
# Update .env with correct password
```

**No products showing:**
```bash
# Check data loaded
python -c "
from neo4j import GraphDatabase
driver = GraphDatabase.driver('bolt://localhost:7687', auth=('neo4j', 'password'))
with driver.session() as s:
    count = s.run('MATCH (p:FashionProduct) RETURN count(p)').single()[0]
    print(f'Products in DB: {count}')
"
```

---

## 📚 Documentation

- **[Complete Setup Guide](file:///C:/Users/manor/.gemini/antigravity/brain/b1fe069d-514d-4733-a971-faedbaa4c4bf/complete_setup_guide.md)** - Detailed instructions
- **[Architecture](file:///C:/Users/manor/.gemini/antigravity/brain/b1fe069d-514d-4733-a971-faedbaa4c4bf/complete_architecture.md)** - How it works
- **[Quick Answers](file:///C:/Users/manor/.gemini/antigravity/brain/b1fe069d-514d-4733-a971-faedbaa4c4bf/quick_answers.md)** - Common questions

---

**Ready to go! 🚀**
