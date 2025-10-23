# Text-to-Speech API

A simple Node.js REST API for converting text to speech using Google TTS.

## Features

- Express.js web server
- POST endpoint for text-to-speech conversion
- Supports multiple languages
- Returns MP3 audio files
- Comprehensive error handling
- No Google Cloud credentials required

## Installation

```bash
npm install
```

## Usage

Start the server:

```bash
npm start
```

The server will run on `http://localhost:3000` by default.

## API Endpoints

### POST /tts

Convert text to speech and receive an MP3 audio file.

**Request:**

```json
{
  "text": "Bonjour, bienvenue !",
  "language": "fr"
}
```

**Response:**
- Content-Type: `audio/mpeg`
- Binary MP3 audio file

**Language Codes:**
- `en` - English
- `fr` - French
- `es` - Spanish
- `de` - German
- `it` - Italian
- `ja` - Japanese
- `ko` - Korean
- `zh` - Chinese
- And many more...

### GET /

Health check endpoint that returns API information.

## Example Usage

### Using cURL

```bash
curl -X POST http://localhost:3000/tts \
  -H "Content-Type: application/json" \
  -d '{"text":"Hello, welcome!","language":"en"}' \
  --output output.mp3
```

### Using JavaScript (Fetch)

```javascript
const response = await fetch('http://localhost:3000/tts', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    text: 'Bonjour, bienvenue !',
    language: 'fr'
  })
});

if (response.ok) {
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  audio.play();
}
```

### Using React

```javascript
const handleTextToSpeech = async () => {
  try {
    const response = await fetch('http://localhost:3000/tts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: 'Hello, world!',
        language: 'en'
      })
    });

    if (response.ok) {
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      // Play audio
      const audio = new Audio(url);
      audio.play();

      // Or download
      const a = document.createElement('a');
      a.href = url;
      a.download = 'speech.mp3';
      a.click();
    }
  } catch (error) {
    console.error('Error:', error);
  }
};
```

## Error Handling

The API returns appropriate HTTP status codes and error messages:

- `400` - Bad Request (invalid input)
- `500` - Internal Server Error (TTS generation failed)
- `504` - Gateway Timeout (request timeout)

Error response format:

```json
{
  "success": false,
  "error": "Error message description"
}
```

## Dependencies

- **express** - Web framework
- **google-tts-api** - Google Text-to-Speech API wrapper
- **axios** - HTTP client for downloading audio files

## License

ISC
