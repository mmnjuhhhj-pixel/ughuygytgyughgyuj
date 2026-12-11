const express = require('express');
const cors = require('cors');
const { GoogleGenAI } = require('@google/genai');

const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));

// তোমার Gemini API Key এখানে বা .env ফাইলে রাখবে
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "AIzaSyB-j61S_9EIRz2egDsqZC0UZwURZlZl5_4"
});

app.post('/api/edit-face', async (req, res) => {
  try {
    const { image, action } = req.body;

    if (!image) {
      return res.status(400).json({ error: "Image is required" });
    }

    // data:image/jpeg;base64,... থেকে mimeType ও pure base64 আলাদা করা
    const match = image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    const mimeType = match ? match[1] : "image/jpeg";
    const base64Data = match ? match[2] : image;

    const promptMap = {
      'Facing Left':
        "Edit this portrait so the person's head and gaze turn slightly to their left. Keep the exact same person, facial features, hair, black shirt, lighting, and plain light wall background unchanged.",
      'Facing Right':
        "Edit this portrait so the person's head and gaze turn slightly to their right. Keep the exact same person, facial features, hair, black shirt, lighting, and plain light wall background unchanged.",
      'Look Up':
        "Edit this portrait so the person tilts their head and looks slightly upward. Keep the exact same person, facial features, hair, clothing, and background unchanged.",
      'Smile':
        "Edit this portrait so the person has a natural, realistic friendly smile. Keep the exact same person, identity, hair, clothing, lighting, and background unchanged.",
      'Blink':
        "Edit this portrait so the person is blinking or winking naturally with eyes closed or half-closed. Keep the exact same person, identity, hair, clothing, and background unchanged.",
      'Straight Front':
        "Edit this portrait so the person faces straight forward naturally. Keep the exact same person, identity, hair, clothing, and background unchanged."
    };

    const prompt = promptMap[action] || promptMap['Straight Front'];

    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-image-preview",
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType: mimeType,
                data: base64Data
              }
            },
            { text: prompt }
          ]
        }
      ],
      config: {
        responseModalities: ["IMAGE", "TEXT"]
      }
    });

    const parts = response?.candidates?.[0]?.content?.parts || [];
    const imagePart = parts.find(p => p.inlineData && p.inlineData.data);

    if (!imagePart) {
      const textPart = parts.find(p => p.text);
      return res.status(422).json({
        error: textPart?.text || "Gemini থেকে ছবি রিটার্ন হয়নি।"
      });
    }

    const outMime = imagePart.inlineData.mimeType || "image/png";
    const editedImage = `data:${outMime};base64,${imagePart.inlineData.data}`;

    res.json({ editedImage });
  } catch (error) {
    console.error("Gemini API Error:", error);
    res.status(500).json({ error: "Gemini AI দিয়ে ছবি এডিট করতে সমস্যা হয়েছে।" });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});