from flask import Flask, request, jsonify
from flask_cors import CORS
from openai import OpenAI
import os
from dotenv import load_dotenv
import logging
from datetime import datetime

# Load environment variables
load_dotenv()

app = Flask(__name__)
CORS(app)  # Enable CORS for all routes

# OpenAI API configuration
api_key = os.getenv('OPENAI_API_KEY')
if not api_key:
    raise ValueError("OPENAI_API_KEY environment variable is required. Please add it to your .env file")

client = OpenAI(api_key=api_key)

def setup_logging():
    if not os.path.exists('logs'):
        os.makedirs('logs')
    
    start_time = datetime.now().strftime('%Y%m%d_%H%M%S')
    log_filename = f'logs/muse_session_{start_time}.log'

    logger = logging.getLogger('MUSE')
    logger.setLevel(logging.INFO)

    logger.handlers = []
    
    file_handler = logging.FileHandler(log_filename)
    file_handler.setLevel(logging.INFO)
    file_handler.setFormatter(logging.Formatter('%(asctime)s - %(message)s'))
    logger.addHandler(file_handler)
    
    logging.getLogger('werkzeug').setLevel(logging.ERROR)  # Flask debug messages
    logging.getLogger('httpx').setLevel(logging.ERROR)    # OpenAI HTTP requests
    logging.getLogger('openai').setLevel(logging.ERROR)   # OpenAI library logs
    
    return logger

logger = setup_logging()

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
    **AI Reasoning:** Fixed past tense and added missing articles. Kept the original meaning clear.

    **Environment:** The user is in a business meeting.  
    **ESL Speech:** "Boss say we need finish project by Friday, but me not sure if can do."  
    **Rephrased Version:** "The boss said we need to finish the project by Friday, but I'm not sure if we can."  
    **AI Reasoning:** Corrected verb tenses and pronouns. Made it sound professional for business.

    **Environment:** The user is at a restaurant.  
    **ESL Speech:** "I want order food. Bring me menu."  
    **Rephrased Version:** "I would like to order food. Could you bring me the menu?"  
    **AI Reasoning:** Made the request more polite and proper for restaurant service.
    """

    final_prompt = f"""
    You are an expert ESL (English as a Second Language) tutor helping students improve their English communication. Your task is to rephrase ESL speech into fluent, natural English while providing educational explanations.

    **Your Process:**
    1. **Identify Issues**: Recognize grammar mistakes, missing articles, incorrect verb forms, and unnatural phrasing
    2. **Apply Grammar Rules**: Use standard English grammar, syntax, and vocabulary appropriate for the context
    3. **Preserve Meaning**: Keep the speaker's original intent and emotional tone
    4. **Explain Reasoning**: Detail what specific changes were made and why, using clear grammatical terminology

    **Key Areas to Address:**
    - Verb tenses and forms
    - Articles (a, an, the)
    - Prepositions
    - Sentence structure
    - Politeness levels appropriate to context
    - Natural word order
    - Pronoun usage

    **Example Format:**
    {example}

    **Now, analyze and rephrase the following:**
    **Environment:** {environment_text}
    **ESL Speech:** "{esl_speech}"

    **Instructions:**
    - Provide a **Rephrased Version** that sounds natural and grammatically correct
    - Include **AI Reasoning** in 1-2 simple sentences explaining the main changes
    - Make your reasoning clear and helpful for ESL learners
    """

    try:
        completion = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are an expert ESL tutor and linguist. You help ESL speakers improve their English by providing corrected versions with detailed explanations of the grammatical and stylistic changes made. Your explanations should be educational and help learners understand English language patterns."},
                {"role": "user", "content": final_prompt}
            ],
            temperature=0.7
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

    **🧠 AI Reasoning:** Made direct version for clear communication and indirect version for polite conversation. Both keep the same meaning.

    **📖 Cultural Learning Guide:**  
    - **Western/Direct Response Pattern:** People may respond with **"Yes, I can"** or **"No, I cannot"** clearly. Direct answers help avoid misunderstandings and are seen as efficient and honest.
    - **Eastern/Indirect Response Pattern:** Instead of saying "No," people may say **"We will try our best"** or **"It may be difficult,"** which implies challenges while avoiding direct refusal that could cause embarrassment or conflict.

    **🌍 Cross-Cultural Communication Principles:**  
    1. **Context Awareness** – High-context cultures rely on implied meaning; low-context cultures prefer explicit statements
    2. **Power Distance** – Some cultures emphasize hierarchy in language choices
    3. **Face-Saving** – Many cultures prioritize maintaining dignity for all parties
    4. **Relationship vs Task** – Some cultures prioritize relationship harmony over task completion
    """

    final_prompt = f"""
    You are a cross-cultural communication expert helping users navigate different cultural communication styles. Your expertise covers cultural dimensions, communication patterns, and social linguistics.

    **Your Analysis Framework:**
    1. **Cultural Context Assessment**: Identify whether the situation benefits from direct or indirect communication
    2. **Relationship Dynamics**: Consider power distance, formality levels, and social hierarchies
    3. **Message Adaptation**: Create versions that respect different cultural norms while preserving intent
    4. **Educational Insight**: Explain the cultural psychology behind different communication approaches

    **Communication Patterns to Address:**
    - High-context vs Low-context communication
    - Direct vs Indirect feedback styles
    - Formal vs Informal register
    - Individual vs Collective orientation
    - Time perception (linear vs flexible)

    **Example Analysis:**
    {example}

    **Now, analyze and adapt the following:**
    **Environment:** {environment_text}
    **Original Speech:** "{original_text}"

    **Provide:**
    - **Explicit (Direct) Communication** version with clear, straightforward language
    - **Implicit (Indirect) Communication** version with subtle, diplomatic phrasing
    - **AI Reasoning** in 1-2 short sentences explaining your cultural choices
    - **Cultural Learning Guide** showing typical response patterns from different cultural backgrounds
    - **Cross-Cultural Communication Principles** relevant to this situation
    """

    try:
        completion = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are a cross-cultural communication specialist with expertise in intercultural linguistics, social anthropology, and international business communication. You help people adapt their communication style for different cultural contexts while explaining the cultural psychology behind these differences."},
                {"role": "user", "content": final_prompt}
            ],
            temperature=0.8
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
    **Broken English Version:** "You bring water?" *(Missing modal verb, incorrect question formation)*
    
    **🧠 AI Reasoning:** Used simple words instead of fancy ones. Made common mistakes ESL learners make.
    
    **Environment:** The user is at an airport.  
    **Fluent Speech:** "Excuse me, would you be able to direct me to the baggage claim area?"  
    **Simplified Version:** "Where is baggage claim?"  
    **Broken English Version:** "Where is the baggages?" *(Countable/uncountable noun confusion)*
    
    **🧠 AI Reasoning:** Changed formal question to simple question. Showed common grammar mistake with plural nouns.

    **📚 ESL Learning Patterns Demonstrated:**
    - **Modal Verb Confusion**: Difficulty with "can/could/would" usage
    - **Question Formation**: Direct translation leading to incorrect word order  
    - **Countable vs Uncountable**: Language transfer errors with noun categories
    - **Politeness Register**: Over-formal or under-formal language for context
    """

    prompt = f"""
    You are an ESL educator and linguistic analyst specializing in language simplification and error analysis. Your role is to make complex English accessible while demonstrating common learning challenges.

    **Your Analytical Process:**
    1. **Complexity Assessment**: Identify advanced vocabulary, complex grammar structures, and formal registers
    2. **Simplification Strategy**: Replace complex elements with basic, high-frequency alternatives
    3. **Error Pattern Analysis**: Create realistic ESL mistakes based on common language transfer issues
    4. **Educational Explanation**: Detail the linguistic reasoning behind your choices

    **Language Elements to Simplify:**
    - Advanced vocabulary → Basic vocabulary
    - Complex sentence structures → Simple subject-verb-object patterns
    - Formal politeness markers → Direct communication
    - Idiomatic expressions → Literal language
    - Passive voice → Active voice

    **Common ESL Error Types to Demonstrate:**
    - Subject-verb agreement (especially with irregular verbs)
    - Article usage (a/an/the omission or misuse)
    - Preposition confusion (in/on/at, for/to/from)
    - Question formation (word order issues)
    - Plural formation (regular vs irregular, countable vs uncountable)
    - Verb tense consistency
    - Modal verb selection and placement

    **Example Analysis:**
    {example}

    **Now, simplify and analyze:**
    **Environment:** {environment_text}  
    **Fluent Speech:** "{fluent_speech}"

    **Provide:**
    - **Simplified Version** using basic vocabulary and simple grammar
    - **Broken English Version** with authentic ESL mistakes and error explanation
    - **AI Reasoning** in 1-2 simple sentences explaining your choices
    - **ESL Learning Patterns** demonstrating the linguistic principles involved
    """

    try:
        completion = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are an expert ESL educator and applied linguist specializing in language acquisition, error analysis, and pedagogical grammar. You help create educational materials that demonstrate both simplified English and common learner errors, with detailed explanations of the linguistic principles involved."},
                {"role": "user", "content": prompt}
            ],
            temperature=0.7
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
        user_name = data.get('user', 'Unknown') 
        
        print(f"Processing: Button {button_type}, Raw Text: '{raw_transcribed_text}', Environment: '{environment_text}'")
        
        button_names = {
            'A': 'Speech Rephrasing',
            'B': 'Speech Simplification', 
            'C': 'Cross-Cultural Enhancement'
        }
        button_name = button_names.get(button_type, f'Button {button_type}')
        
        if not raw_transcribed_text:
            print("No text provided")
            return jsonify({"error": "No text provided"}), 400
        
        # STEP 1: Add proper punctuation to raw speech
        print("Step 1: Adding punctuation to raw speech...")
        punctuated_text = add_punctuation_to_speech(raw_transcribed_text)
        print(f"Punctuated text: '{punctuated_text}'")

        logger.info(f"[INPUT] USER [{user_name}] - {button_name}: '{punctuated_text}' (Environment: {environment_text})")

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

        logger.info(f"[OUTPUT] SYSTEM RESPONSE to [{user_name}] - {button_name}: {response}")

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
    # print("Starting Enhanced MUSE API Server with OpenAI...")
    # print("   Available endpoints:")
    # print("   GET  /health - Health check")
    # print("   POST /process-speech - Process transcribed speech (with punctuation correction)")
    # print("   POST /test-buttons - Test all button functions")
    # print("   POST /punctuation-only - Test punctuation correction only")
    # print("\n🔧 Processing Flow:")
    # print("   Step 1: Raw Speech → GPT Punctuation Correction")
    # print("   Step 2: Punctuated Text → Treatment (A/B/C)")
    # print("\n📝 Button Functions:")
    # print("   A - ESL Speech Rephrasing")
    # print("   B - Speech Simplification")
    # print("   C - Cross-Cultural Communication")
    # print(f"\n⚡ Powered by OpenAI GPT-4o")
    print(f"Server running on: http://localhost:5001")
    
    app.run(host='0.0.0.0', port=5001, debug=True)