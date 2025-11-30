# BTP Final Presentation - Detailed Report

## Table of Contents

1. [Presentation Slides](#presentation-slides)
2. [Problems Faced](#problems-faced)
3. [Conclusion](#conclusion)
4. [Future Scope](#future-scope)

---

## Presentation Slides

### Slide 1

```
AGENTIC AI ECOSYSTEM 
FOR MODERN RETAIL
December 1,2025 5th Sem
Supervisor : Dr. Sanga Chaki
Aadarsh Chaudhary 112315001
Divyansh Nagar 112315057
Manorath 112315102
Mridul Bansal 112315109
Kumar Mangalam Mishra 112316022
BTP   End Term
Minor Project - II
1
```

---

### Slide 2

```
BTP 2
C O N C L U S I O N
I N TR O D U C TI O N
M O TI VATI O N
M E TH O D O L O G Y
P R O P O S ED  S O L U TI O N
01
02
05
04
03
F U TU R E  S C O P E
R E F E R E N C ES
06
07
10
09
08
R E S U LTS
P R O B L E M  S TATE M E N T
P R O B L E M S FAC E D
TABLE OF CONTENTS
```

---

### Slide 3

```
INTRODUCTION
BTP 3
 Retail is shifting towards AI-driven, conversational 
experiences. Customers now expect smart assistants 
that understand natural language, personalize 
recommendations, and respond instantly.
 We built an Agentic AI Ecosystem that autonomously 
detects user intent, identifies product categories, and 
retrieves relevant results using vector search and LLM 
reasoning.
Our system currently supports Laptops and Fashion, 
showcasing how a single AI workflow can intelligently 
adapt to multiple retail domains.
```

---

### Slide 4

```
MOTIVATION
3
 Traffic to Retail sites from GenAI chat services increased 4,700% 
YoY in July 2025, according to Adobe and spend 32% more time 
on the site, browse 10% more pages, and have a 27% lower 
bounce rate.
 According to a McKinsey,71% of consumers expect companies to 
deliver personalized interactions and 76% percent get frustrated 
when this doesn’t happen.
A clear market need exists for intelligent systems that provide 
personalized recommendations to improve satisfaction. 
Fig 1
Fig 2
BTP
```

---

### Slide 5

```
PROBLEM STATEMENT
BTP 5
 Online Shopping feels impersonal and broken, Customers can't get the expert, friendly help 
that a real salesperson offers. They have to jump between different websites and apps, 
which gets confusing and frustrating.
 Today's shopping websites aren't smart enough to act like a single, helpful guide. They fail 
to understand a customer's feelings, suggest matching items from other brands, or connect 
online browsing with a visit to a real store. 
This gap leads to unhappy customers, missed sales, and people not wanting to shop with that 
brand again.
```

---

### Slide 6

```
BTP 6
PROPOSED
SOLUTION
Fig 3 Agentic AI
 Agentic Workflow
 A LangGraph autonomous agent that manages the entire user journey 
from understanding intent and searching products to managing the cart 
and checking loyalty points, applicable coupons.
 Graph Database
× Flat databases struggle with complex product relationships.
 Uses Neo4j to model products, categories, and attributes, enabling fast 
and complex filtering (e.g. “Suitable summer outfits").
 Personalized Recommendation & Hybrid Search System
× Generic product listing don’t convert, traditional search misses' context; 
Vector search misses exact keywords.
 A unified engine with a Real-Time User Embedding System (learning 
from search, views, cart adds) & Hybrid Search Architecture that uses:
 BM25 for exact keyword matches
 Vector Search for semantic understanding
 Reciprocal Rank Fusion (RRF) to merge and rank results accurately 
for highly personalized discovery.
```

---

### Slide 7

```
BTP 7
 Intelligent Conversational Recommendation Agent (Open)
 Replaces rigid keyword search with natural language understanding.
 A simple chat interface that understands complex queries like"Show me summer shirts and jeans for men".
 Powered by Google Gemini and LangGraph for stateful, context-aware conversations.

```

---

### Slide 8

```
METHODOLOGY
The Agentic Workflow
 Intent Recognition: When a user queries 
(e.g., "Best gaming laptop under 1 lakh"), 
the LangGraph agent analyzes the intent.
 Dynamic Tool Calling: The agent 
intelligently selects the right tool:
search_products : For discovery.
add_to_cart : For purchase intent.
get_loyalty_status :  User account info.
02
Data Ingestion & 
Knowledge Graph Construction
 Data Processing: After Scraping Raw datasets 
(Fashion & Laptops) are cleaned and structured.
 Vectorization: Use Sentence Transformers (all-
MiniLM-L6-v2) to convert product descriptions 
into 384-dimensional vector embeddings.
 Graph Ingestion: Products are loaded 
into Neo4j, creating nodes for Products, 
Categories, and Brands to establish relationships.
01
8BTP
```

---

### Slide 9

```
BTP 9
Real-Time Personalization
Interaction Tracking
 Every click, view, and cart addition 
is logged in SQLite.
 User Profiling: The system 
continuously updates a "User 
Embedding" vector that represents 
the user's evolving taste.
 Adaptive Ranking: Future search 
results are re-ranked based on 
similarity to this User Embedding, 
ensuring the results feel "tailored" 
to them. (For You page)
04
Hybrid Search Execution
 Semantic Search (Vector): Finds 
products with similar meaning (e.g., 
understanding that "coding 
machine" implies high RAM/CPU).
 Keyword Search (BM25): Filters 
for exact constraints (e.g., "16GB 
RAM", "Samsung").
 Result Fusion: The Reciprocal 
Rank Fusion algorithm merges 
both the two lists to rank the most 
relevant products at the top.
03
Contextual Response 
Generation:
Google Gemini takes 
the ranked products & 
generates a natural, 
helpful response, 
explaining why these 
products fit the user's 
request.
05
```

---

### Slide 10

```
Category Technology Primary Function
AI & 
Orchestration
Google Gemini Advanced natural language understanding & generation.
LangGraph Building stateful, agentic workflows & managing 
conversation history.
LangChain Tool orchestration and LLM integration.
Data & Search
Neo4j (Graph DB) Stores complex product relationships & enables high-
speed hybrid search.
SQLite Manages user sessions, cart data, and interaction 
history.
Sentence Transformers
(all-MiniLM-L6-v2) Generates high-quality embeddings for semantic search.
Playwright For Data Scraping from Flipkart, Myntra etc.
```

---

### Slide 11

```
RESULTS
11BTP
```

---

### Slide 12

```
PROBLEMS FACED
12BTP
```

---

### Slide 13

```
CONCLUSION
13BTP
```

---

### Slide 14

```
FUTURE SCOPE
BTP 14

```

---

### Slide 15

```
BTP 15
REFERENCES
[1] M. Blut, N. V. Wünderlich, and C. Brock, "Facilitating retail customers’ use of AI-based virtual assistants: A 
meta-analysis," Journal of Retailing, vol. 100, no. 2, pp. 293-315, 2024.
[2] P . Thakkar and A. Yadav, "Personalized recommendation systems using multimodal, autonomous, multi 
agent systems," arXiv preprint arXiv:2410.19855, 2024.
[3] Alexander, Bethan, and Rosemary Varley. "Retail futures: Customer experience, phygital retailing, and the 
Experiential Retail Territories perspective." Journal of Retailing and Consumer Services 82 (2025): 104108.
[4] D. Lopez-Lopez and M. B. Iniesta, "The impact of conversational AI on consumer decision-making: A 
systematic review and cluster analysis," International Journal of Engineering Business Management, vol. 17, 
2025, Art. no. 18479790251351889.
[5] A. Mari, A. Mandelli, and R. Algesheimer, "Empathic voice assistants: Enhancing consumer responses in 
voice commerce," Journal of Business Research, vol. 175, 2024, Art. no. 114566.
[6] L. Liu and S. H. Lee, "Do People Really Care if it's Phygital Retail? Exploring the Relationship Between 
Customer Experiences and Customer Behaviors," Asia Marketing Journal, vol. 26, no. 3, pp. 186-200, 2024
BTP 15
```

---

## Problems Faced

### Technical Challenges

**TODO: Expand this section with:**
- Database integration issues
- LangGraph implementation challenges
- Neo4j vector search optimization
- Frontend-backend integration

### Data-Related Issues

**TODO: Expand this section with:**
- Data quality and cleaning
- Embedding generation performance
- Search accuracy tuning

---

## Conclusion

**TODO: Write comprehensive conclusion covering:**
- Project achievements
- Key learnings
- Impact and benefits
- How objectives were met

---

## Future Scope

### Short-term Enhancements

**TODO: Add immediate improvements:**
- Additional product categories
- Enhanced personalization
- Mobile app development

### Long-term Vision

**TODO: Add future possibilities:**
- Multi-language support
- Voice-based interaction
- AR/VR integration for product visualization
- Advanced analytics and insights

