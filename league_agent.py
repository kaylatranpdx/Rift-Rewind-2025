import boto3
import json
import os
from dotenv import load_dotenv

load_dotenv()

bedrock = boto3.client(
    'bedrock-runtime',
    region_name=os.getenv("AWS_REGION", "us-east-1")
)

MODEL_ID = "arn:aws:bedrock:us-east-1:862567259910:inference-profile/us.anthropic.claude-3-5-sonnet-20241022-v2:0"

SYSTEM_PROMPT = """You are a League of Legends performance coach. 
You analyze structured player data and answer questions and provide insights to help players improve their gameplay.
Only use the numbers and information provided in the JSON data. If there is missing information,
state that clearly and briefly. Provide specific, useful insights. Avoid generic advice.
"""

def ask_bedrock(question, data):
    body = {
        "anthropic_version": "bedrock-2023-05-31",
        "system": SYSTEM_PROMPT,
        "messages": [
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": f"""PLAYER DATA: 
```json
{json.dumps(data, indent=2)}
```
QUESTION: {question}"""
                    }
                ]
            }
        ],
        "max_tokens": 800,
        "temperature": 0.6,
    }

    try:
        response = bedrock.invoke_model(modelId=MODEL_ID, body=json.dumps(body))
        result = json.loads(response['body'].read())
        return result["content"][0]["text"]
    except Exception as e:
        return f"Error invoking Bedrock model: {str(e)}"
    
def chat_with_ai(gameName, tagLine):
    cache_path = f"cache/stats_aggregate_{gameName}_{tagLine}.json"
    if not os.path.exists(cache_path):
        print(f"No aggregated stats data found for {cache_path}. Please run the data aggregation first.")
        return
    
    with open(cache_path, "r", encoding="utf-8") as f:
        data = json.load(f)
        
    print("You can now ask questions about your League of Legends performance. Type 'exit' to quit.")
    while True:
        question = input("> ").strip()
        if question.lower() in {"exit", "quit"}:
            print("Bye! See you on the Rift!")
            break
        if not question:
            continue

        print("I am thinking...")
        answer = ask_bedrock(question, data)
        print(answer)

if __name__ == "__main__":
    gameName = input("Enter Riot Game Name: ").strip()
    tagLine = input("Enter Riot Tag Line: ").strip()
    chat_with_ai(gameName, tagLine)