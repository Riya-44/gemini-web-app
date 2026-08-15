import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import multer from 'multer';
import pdfParse from 'pdf-parse';
import { GoogleGenerativeAI } from '@google/generative-ai';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
const upload = multer({ storage: multer.memoryStorage() });
const documentStore = new Map();

// 1. Upload & Extract PDF
app.post('/api/upload', upload.single('pdf'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No PDF provided.' });
    
    const parsedData = await pdfParse(req.file.buffer);
    const text = parsedData.text ? parsedData.text.trim() : '';
    if (!text) {
      return res.status(400).json({ error: 'Could not extract text. The PDF might be scanned or image-based.' });
    }

    const docId = Date.now().toString();
    documentStore.set(docId, text);

    res.json({ docId, filename: req.file.originalname, pageCount: parsedData.numpages });
  } catch (error) {
    console.error('Upload Error:', error);
    res.status(500).json({ error: error.message || 'Failed to process PDF.' });
  }
});

// 2. Ask AI Question
app.post('/api/ask', async (req, res) => {
  try {
    const { docId, question } = req.body;
    const documentText = documentStore.get(docId);
    
    if (!documentText) {
      return res.status(404).json({ error: 'Document session lost. Please click "Remove PDF" and re-upload your document.' });
    }

    const systemInstruction = `You are a study assistant. Answer strictly based on the provided PDF context. If the answer isn't in the PDF, explicitly say: "I couldn't find the answer in the provided PDF."`;
    
    const safeTextContext = documentText.slice(0, 40000); 
    const userPrompt = `DOCUMENT CONTENT:\n${safeTextContext}\n\nSTUDENT QUESTION:\n${question}`;

   const candidateModels = ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-3.6-flash'];
    
    let answerText = null;
    let lastError = null;

    for (const modelName of candidateModels) {
      try {
        console.log(`Trying model: ${modelName}...`);
        const model = genAI.getGenerativeModel({
          model: modelName,
          systemInstruction: systemInstruction,
        });

        const result = await model.generateContent(userPrompt);
        if (result && result.response) {
          answerText = result.response.text();
          console.log(`Success using ${modelName}!`);
          break;
        }
      } catch (err) {
        console.warn(`Model ${modelName} failed. Reason: ${err.message}`);
        lastError = err;
      }
    }

    if (!answerText) {
      throw lastError || new Error('All model attempts failed.');
    }

    res.json({ answer: answerText });
  } catch (error) {
    console.error('AI Processing Error:', error.message);
    res.status(500).json({ error: error.message || 'AI failed to generate an answer.' });
  }
});

// 3. Remove Document
app.delete('/api/document/:docId', (req, res) => {
  documentStore.delete(req.params.docId);
  res.json({ success: true });
});

app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));