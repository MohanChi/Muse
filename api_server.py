from flask import Flask, request, jsonify
from flask_cors import CORS
from openai import OpenAI
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

app = Flask(__name__)
CORS(app)  # Enable CORS for all routes

# OpenAI API configuration
api_key = os.getenv('OPENAI_API_KEY')
if not api_key:
    raise ValueError("OPENAI_API_KEY environment variable is required. Please add it to your .env file")

client = OpenAI(api_key=api_key)

def add_punctuation_to_speech(raw_speech):
    """
    Add proper punctuation to raw speech transcription using GPT
    """
    prompt = f"""
    Please add proper punctuation to the following speech transcription. 
    Keep the exact same words and word order, only add punctuation marks like periods, commas, question marks, exclamation points, etc.
    Make it natural and readable while preserving the original meaning and style.
    
    Do not change any words, do not rephrase, do not correct grammar - only add punctuation.
    
    Raw speech: "{raw_speech}"
    
    Return only the punctuated version without any additional text or explanations.
    """

    try:
        completion = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are a punctuation expert. Add proper punctuation to speech transcriptions without changing any words or grammar. Only add punctuation marks."},
                {"role": "user", "content": prompt}
            ],
            max_tokens=500,
            temperature=0.1  # Low temperature for consistent punctuation
        )
        
        punctuated_text = completion.choices[0].message.content.strip()
        
        # Remove any quotes that might be added by the AI
        if punctuated_text.startswith('"') and punctuated_text.endswith('"'):
            punctuated_text = punctuated_text[1:-1]
        
        return punctuated_text
        
    except Exception as e:
        print(f"OpenAI API error in add_punctuation_to_speech: {e}")
        # If punctuation fails, return original text
        return raw_speech

def rephrase_esl_speech(esl_speech, environment_text):
    example = f"""
    Example:
    **Environment:** The user is in a classroom.  
    **ESL Speech:** "Yesterday I go library and read book. It very interesting."  
    **Rephrased Version:** "Yesterday, I went to the library and read a book. It was very interesting."  
    **Explanation:** Fixes verb tense ("go" → "went"), adds missing articles ("library" → "the library", "book" → "a book"), and corrects sentence structure.

    **Environment:** The user is in a business meeting.  
    **ESL Speech:** "Boss say we need finish project by Friday, but me not sure if can do."  
    **Rephrased Version:** "The boss said we need to finish the project by Friday, but I'm not sure if we can."  
    **Explanation:** Corrects verb tense ("say" → "said"), adds missing articles ("project" → "the project"), and improves sentence clarity.

    **Environment:** The user is at a restaurant.  
    **ESL Speech:** "I want order food. Bring me menu."  
    **Rephrased Version:** "I would like to order food. Could you bring me the menu?"  
    **Explanation:** Enhances politeness ("I want" → "I would like"), adds missing article ("menu" → "the menu"), and improves natural phrasing.

    **Environment:** The user is traveling.  
    **ESL Speech:** "Where is train station? I need go airport fast."  
    **Rephrased Version:** "Where is the train station? I need to go to the airport quickly."  
    **Explanation:** Adds missing articles ("train station" → "the train station"), corrects missing preposition ("go airport" → "go to the airport"), and improves adverb usage ("fast" → "quickly").

    **Environment:** The user is at a doctor's office.  
    **ESL Speech:** "My stomach hurt since three days. Can you give medicine?"  
    **Rephrased Version:** "My stomach has been hurting for three days. Can you prescribe some medicine?"  
    **Explanation:** Fixes verb tense ("hurt" → "has been hurting"), corrects time expression ("since three days" → "for three days"), and enhances natural medical phrasing.

    """

    final_prompt = f"""
        The user is an ESL (English as a Second Language) speaker and wants their speech to be rephrased into fluent, natural English while keeping the original meaning.
        The rephrased speech should be grammatically correct and appropriate for the given environment.

        Please ensure:
        - The rephrased speech is natural, fluent, and grammatically correct.
        - The meaning remains unchanged.
        - The speech aligns with the communication style expected in the given environment.
        - A brief explanation is included for each rephrased version.

        Here is an example:
        {example}

        Based on the following ESL speech and environment, rephrase the speech into natural English:
        **Environment:** {environment_text}
        **ESL Speech:** {esl_speech}
    """

    try:
        completion = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are a helpful assistant that rephrases ESL speech into fluent, natural English while preserving its meaning."},
                {"role": "user", "content": final_prompt}
            ]
        )
        return completion.choices[0].message.content
    except Exception as e:
        print(f"OpenAI API error in rephrase_esl_speech: {e}")
        return f"**Environment:** {environment_text}\n**ESL Speech:** \"{esl_speech}\"\n**Error:** Unable to process with OpenAI. Please check your API key and try again."

def enhance_cross_cultural_communication(original_text, environment_text):
    example = f"""
    Example:
    
    **Environment:** The user is in a business setting, requesting a deadline.  
    **Original Speech:** "I need this ready for Tuesday."  

    **🔹 Explicit (Direct) Communication:** "Can you finish this by Tuesday?"  
    **🔹 Implicit (Indirect) Communication:** "Tuesday is quite important for this. Do you think it will be possible?"  

    **📖 Cultural Learning Guide:**  
    - **Western (Direct Response):** People may say **"Yes, I can"** or **"No, I cannot"** clearly. Direct answers help avoid misunderstandings.  
    - **Eastern (Indirect Response):** Instead of saying "No," people may say **"We will try our best"** or **"It may be difficult"**, avoiding direct refusal while implying challenges.  

    **Environment:** The user is declining an invitation.  
    **Original Speech:** "I cannot come to the party."  

    **🔹 Explicit (Direct) Communication:** "Sorry, I can't make it."  
    **🔹 Implicit (Indirect) Communication:** "I really wish I could come, but I may be busy that day."  

    **📖 Cultural Learning Guide:**  
    - **Western (Direct Response):** It's okay to say "No" politely.  
    - **Eastern (Indirect Response):** People often soften their response to avoid disappointing others.  

    **🌍 General Cross-Cultural Communication Tips:**  
    1. **Maintain etiquette** – Be respectful of different cultural norms.  
    2. **Avoid slang** – Not everyone understands informal language.  
    3. **Speak slowly** – This helps ensure clarity, especially in multilingual conversations.  
    4. **Keep it simple** – Use short, clear sentences to avoid confusion.  
    5. **Practice active listening** – Show interest and confirm understanding.  
    6. **Take turns to talk** – Avoid interrupting others.  
    7. **Write things down** – Useful in business or when discussing important details.  
    8. **Avoid closed questions** – Instead of "Did you understand?", ask "What do you think?".  
    9. **Be careful with humor** – Jokes don't always translate well across cultures.  
    10. **Be supportive** – Encourage communication without making others feel uncomfortable.  
    """

    final_prompt = f"""
        The user wants to improve their speech for better cross-cultural communication, ensuring it aligns with different cultural expectations regarding direct and indirect communication.

        Please ensure:
        - The speech is adapted into **two communication styles**:
          1. **Explicit (Direct) Communication**
          2. **Implicit (Indirect) Communication**
        - The adapted versions should maintain the original meaning but align with culturally expected norms.
        - Provide a **Cultural Learning Guide** that explains why each communication style is different.
        - Include **General Cross-Cultural Communication Tips** to help the user improve their communication skills across different cultures.

        Here is an example:
        {example}

        Based on the following speech and environment, provide:
        - **Explicit (Direct) Communication**
        - **Implicit (Indirect) Communication**
        - A **Cultural Learning Guide** explaining the differences.
        - **General Cross-Cultural Communication Tips** for effective conversation.

        **Environment:** {environment_text}
        **Original Speech:** {original_text}
    """

    try:
        completion = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are an expert in cross-cultural communication, helping users adapt their speech by offering explicit (direct) and implicit (indirect) phrasing. Your goal is to provide cultural learning through explanations and real-world examples."},
                {"role": "user", "content": final_prompt}
            ]
        )
        return completion.choices[0].message.content
    except Exception as e:
        print(f"OpenAI API error in enhance_cross_cultural_communication: {e}")
        return f"**Environment:** {environment_text}\n**Original Speech:** \"{original_text}\"\n**Error:** Unable to process with OpenAI. Please check your API key and try again."

def simplify_fluent_speech(fluent_speech, environment_text):
    example = f"""
    Example:

    **Environment:** The user is in a restaurant.  
    **Fluent Speech:** "Could you kindly bring me a glass of water when you have a moment?"  
    **Simplified Version:** "Can you bring me some water?"  
    **Broken English:** "You bring water?" *(Wrong word order for questions, missing article)*  

    **Environment:** The user is at an airport.  
    **Fluent Speech:** "Excuse me, would you be able to direct me to the baggage claim area?"  
    **Simplified Version:** "Where is baggage claim?"  
    **Broken English:** "Where is baggage?" *(Countable/uncountable mixup)*  

    **Environment:** The user is asking for help at a store.  
    **Fluent Speech:** "Could you assist me in locating the detergent aisle, please?"  
    **Simplified Version:** "Where is the detergent section?"  
    **Broken English:** "Where is a detergent?" *(Misuse of articles, wrong preposition)*  

    **Environment:** The user is in a taxi.  
    **Fluent Speech:** "I need to get to the downtown area as soon as possible. Could you take the fastest route?"  
    **Simplified Version:** "Go downtown fast, please."  
    **Broken English:** "Go to downtown quickly." *(Wrong preposition, misusing adverb/adjective)*  

    **Environment:** The user is at a job interview.  
    **Fluent Speech:** "I am eager to contribute my skills and experience to this company and grow within the role."  
    **Simplified Version:** "I want to use my skills to help this company and improve."  
    **Broken English:** "I want use my skill for help company." *(Subject-verb agreement, incorrect plural nouns, wrong preposition)*  

    **Environment:** The user is making small talk with a friend.  
    **Fluent Speech:** "The weather has been quite unpredictable lately, hasn't it?"  
    **Simplified Version:** "The weather changes a lot these days."  
    **Broken English:** "The weather is changing many." *(Misusing adverbs and adjectives, present perfect mistake)*  

    **Environment:** The user is giving feedback at work.  
    **Fluent Speech:** "This report contains data that is essential for our project."  
    **Simplified Version:** "This report has important data for our project."  
    **Broken English:** "This report have data which is very important." *(Subject-verb agreement, which/that mistake)*  
    """

    prompt = f"""
    The user wants to make fluent English easier to understand but still keep the meaning clear.
    Also, create a broken English version with missing words, incorrect grammar, and common ESL mistakes.

    Please make sure:
    - The simplified version uses easy words and simple grammar.
    - The broken English version has common mistakes ESL learners make, including:
      1. Wrong word order for questions
      2. Subject-verb agreement errors
      3. Misuse of articles (a, an, the)
      4. Confusion between countable and uncountable nouns
      5. Incorrect plural nouns
      6. Wrong prepositions
      7. Incorrect use of irregular verbs
      8. Misusing adverbs and adjectives
      9. Present perfect tense errors
      10. Confusion between "which" and "that"
    - The meaning stays the same in all versions.

    Here is an example:
    {example}

    Now, based on this fluent speech and environment, generate:
    - A **simplified version** with easy words.
    - A **broken English version** with mistakes.

    **Environment:** {environment_text}  
    **Fluent Speech:** {fluent_speech}
    """

    try:
        completion = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are good at making English easier to understand and creating examples of broken English with common ESL mistakes."},
                {"role": "user", "content": prompt}
            ]
        )
        return completion.choices[0].message.content
    except Exception as e:
        print(f"OpenAI API error in simplify_fluent_speech: {e}")
        return f"**Environment:** {environment_text}\n**Fluent Speech:** \"{fluent_speech}\"\n**Error:** Unable to process with OpenAI. Please check your API key and try again."

# API Routes
@app.route('/health', methods=['GET'])
def health_check():
    try:
        # Test OpenAI connection
        test_completion = client.chat.completions.create(
            model="gpt-4o",
            messages=[{"role": "user", "content": "Hello"}],
            max_tokens=5
        )
        openai_status = "connected"
    except Exception as e:
        openai_status = f"error: {str(e)}"
    
    return jsonify({
        "status": "healthy", 
        "message": "MUSE API with OpenAI is running",
        "openai_status": openai_status,
        "port": 5001
    })

@app.route('/process-speech', methods=['POST'])
def process_speech():
    try:
        print(f"Received request from {request.remote_addr}")
        data = request.get_json()
        print(f"Request data: {data}")
        
        if not data:
            print("No JSON data provided")
            return jsonify({"error": "No JSON data provided"}), 400
        
        raw_transcribed_text = data.get('text', '')
        button_type = data.get('buttonType', 'A')
        environment_text = data.get('environment', 'general conversation')
        
        print(f"Processing: Button {button_type}, Raw Text: '{raw_transcribed_text}', Environment: '{environment_text}'")
        
        if not raw_transcribed_text:
            print("No text provided")
            return jsonify({"error": "No text provided"}), 400
        
        # STEP 1: Add proper punctuation to raw speech
        print("Step 1: Adding punctuation to raw speech...")
        punctuated_text = add_punctuation_to_speech(raw_transcribed_text)
        print(f"Punctuated text: '{punctuated_text}'")
        
        # STEP 2: Process with the appropriate treatment using punctuated text
        if button_type == 'A':
            print("Step 2: Processing ESL Speech Rephrasing with OpenAI...")
            response = rephrase_esl_speech(punctuated_text, environment_text)
            response_type = "ESL Rephrasing"
            
        elif button_type == 'B':
            print("Step 2: Processing Speech Simplification with OpenAI...")
            response = simplify_fluent_speech(punctuated_text, environment_text)
            response_type = "Speech Simplification"
            
        elif button_type == 'C':
            print("Step 2: Processing Cross-Cultural Communication with OpenAI...")
            response = enhance_cross_cultural_communication(punctuated_text, environment_text)
            response_type = "Cross-Cultural Communication"
            
        else:
            print(f"Invalid button type: {button_type}")
            return jsonify({"error": "Invalid button type"}), 400
        
        print(f"Successfully processed {response_type}")
        print(f"Response length: {len(response)} characters")
        
        return jsonify({
            "success": True,
            "original_raw_text": raw_transcribed_text,
            "punctuated_text": punctuated_text,
            "button_type": button_type,
            "response_type": response_type,
            "processed_response": response,
            "environment": environment_text,
            "powered_by": "OpenAI GPT-4o",
            "processing_steps": [
                "1. Added punctuation to raw speech",
                f"2. Applied {response_type} treatment"
            ]
        })
        
    except Exception as e:
        print(f"Error processing speech: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({"error": f"Internal server error: {str(e)}"}), 500

@app.route('/test-buttons', methods=['POST'])
def test_buttons():
    """Test endpoint to see what each button does"""
    try:
        data = request.get_json()
        raw_test_text = data.get('text', 'I go store yesterday and buy some food')
        environment = data.get('environment', 'casual conversation')
        
        print(f"🧪 Testing all buttons with raw text: '{raw_test_text}'")
        
        # Step 1: Add punctuation
        punctuated_text = add_punctuation_to_speech(raw_test_text)
        print(f"Punctuated text: '{punctuated_text}'")
        
        # Test all three functions with punctuated text
        results = {
            'punctuation_step': {
                'raw_text': raw_test_text,
                'punctuated_text': punctuated_text,
                'description': 'First step: Added proper punctuation to raw speech'
            },
            'A': {
                'name': 'ESL Rephrasing',
                'description': 'Fixes grammar and makes speech more natural',
                'result': rephrase_esl_speech(punctuated_text, environment)
            },
            'B': {
                'name': 'Speech Simplification',
                'description': 'Simplifies complex speech and shows common mistakes',
                'result': simplify_fluent_speech(punctuated_text, environment)
            },
            'C': {
                'name': 'Cross-Cultural Communication',
                'description': 'Provides direct and indirect communication styles',
                'result': enhance_cross_cultural_communication(punctuated_text, environment)
            }
        }
        
        return jsonify({
            "success": True,
            "raw_test_text": raw_test_text,
            "punctuated_test_text": punctuated_text,
            "environment": environment,
            "results": results,
            "powered_by": "OpenAI GPT-4o",
            "note": "All treatments now use punctuated text as input"
        })
        
    except Exception as e:
        return jsonify({"error": f"Test failed: {str(e)}"}), 500

@app.route('/punctuation-only', methods=['POST'])
def punctuation_only():
    """Test endpoint for punctuation correction only"""
    try:
        data = request.get_json()
        raw_text = data.get('text', '')
        
        if not raw_text:
            return jsonify({"error": "No text provided"}), 400
        
        print(f"Testing punctuation for: '{raw_text}'")
        punctuated_text = add_punctuation_to_speech(raw_text)
        
        return jsonify({
            "success": True,
            "raw_text": raw_text,
            "punctuated_text": punctuated_text,
            "powered_by": "OpenAI GPT-4o"
        })
        
    except Exception as e:
        return jsonify({"error": f"Punctuation test failed: {str(e)}"}), 500

if __name__ == '__main__':
    print("🚀 Starting Enhanced MUSE API Server with OpenAI...")
    print("   Available endpoints:")
    print("   GET  /health - Health check")
    print("   POST /process-speech - Process transcribed speech (with punctuation correction)")
    print("   POST /test-buttons - Test all button functions")
    print("   POST /punctuation-only - Test punctuation correction only")
    print("\n🔧 Processing Flow:")
    print("   Step 1: Raw Speech → GPT Punctuation Correction")
    print("   Step 2: Punctuated Text → Treatment (A/B/C)")
    print("\n📝 Button Functions:")
    print("   A - ESL Speech Rephrasing")
    print("   B - Speech Simplification")
    print("   C - Cross-Cultural Communication")
    print(f"\n⚡ Powered by OpenAI GPT-4o")
    print(f"🌐 Server running on: http://localhost:5001")
    
    app.run(host='0.0.0.0', port=5001, debug=True)