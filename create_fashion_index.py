import os
from neo4j import GraphDatabase
from dotenv import load_dotenv

load_dotenv()

NEO4J_URI = os.getenv("NEO4J_URI", "bolt://localhost:7687")
NEO4J_USER = os.getenv("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD", "password")

def create_fashion_index():
    driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
    try:
        with driver.session() as session:
            print("Creating full-text index for FashionProduct...")
            
            # Drop if exists (to ensure clean state)
            try:
                session.run("DROP INDEX fashion_bm25_index IF EXISTS")
                print("Dropped existing index if any.")
            except Exception as e:
                print(f"Note: {e}")

            # Create index
            query = """
            CREATE FULLTEXT INDEX fashion_bm25_index IF NOT EXISTS
            FOR (p:FashionProduct)
            ON EACH [p.productDisplayName, p.articleType, p.baseColour, p.brand, p.description, p.usage, p.season]
            """
            session.run(query)
            print("✅ Created full-text index: fashion_bm25_index")
            
    except Exception as e:
        print(f"❌ Error creating index: {e}")
    finally:
        driver.close()

if __name__ == "__main__":
    create_fashion_index()
