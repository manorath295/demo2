import os
from neo4j import GraphDatabase
from dotenv import load_dotenv

load_dotenv()

NEO4J_URI = os.getenv("NEO4J_URI", "bolt://localhost:7687")
NEO4J_USER = os.getenv("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD", "password")

def check_indexes():
    driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
    try:
        with driver.session() as session:
            result = session.run("SHOW INDEXES")
            print("Existing Indexes:")
            for record in result:
                print(f"- Name: {record['name']}, Type: {record['type']}, Entity: {record['entityType']}, Labels: {record['labelsOrTypes']}, Properties: {record['properties']}")
    except Exception as e:
        print(f"Error checking indexes: {e}")
    finally:
        driver.close()

if __name__ == "__main__":
    check_indexes()
