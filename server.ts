import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({ apiKey: apiKey || 'dummy-key' });

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // API Routes
  app.post('/api/analyze-ticket', async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body;
      if (!imageBase64) {
        return res.status(400).json({ error: 'No image provided' });
      }

      if (!apiKey) {
        // Fallback mock response if API key is missing
        return res.json({
          supplier: "Proveedor Local (Demo)",
          date: new Date().toISOString().split('T')[0],
          category: "Abarrotes",
          total: 450.00,
          items: [{ name: "Insumo genérico", qty: 1, unit: "pza", price: 450.00 }]
        });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
          {
            inlineData: {
              data: imageBase64,
              mimeType: mimeType || 'image/jpeg'
            }
          },
          {
            text: `Analiza este ticket de compra de un restaurante mexicano ("El Rincón Chiapaneco"). Extrae la siguiente información en formato JSON puro (sin comillas de markdown si es posible, o solo JSON):
            {
              "supplier": "Nombre del proveedor o tienda",
              "date": "YYYY-MM-DD (fecha del ticket o hoy)",
              "category": "Una de estas: Carnes, Lácteos, Abarrotes, Frutas y verduras, Secos, Desechables",
              "total": número con el total pagado,
              "items": [
                {
                  "name": "nombre del producto",
                  "qty": número de cantidad,
                  "unit": "kg, l, pza, g, etc.",
                  "price": precio unitario o total del renglón
                }
              ]
            }
            Devuelve ÚNICAMENTE el objeto JSON válido.`
          }
        ]
      });

      const text = response.text || '{}';
      // Clean markdown code blocks if any
      const cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      res.json(parsed);
    } catch (err: any) {
      console.error('Error analyzing ticket:', err);
      res.status(500).json({ error: err.message || 'Error al analizar el ticket con IA' });
    }
  });

  app.post('/api/chat', async (req, res) => {
    try {
      const { message, history } = req.body;
      if (!apiKey) {
        return res.json({
          reply: "¡Oye chico! Pon la API key de Gemini en los secretos para que El Patrón te dé consejos de alta cocina y finanzas con todo el poder."
        });
      }

      const chatHistory = (history || []).map((h: any) => ({
        role: h.role,
        parts: [{ text: h.text }]
      }));

      const chat = ai.chats.create({
        model: 'gemini-2.5-flash',
        history: chatHistory,
        config: {
          systemInstruction: `Eres "El Patrón", un asesor de negocios y jefe de cocina rudo pero de gran corazón con el estilo y actitud de Tony Montana (Scarface). Hablas con jerga cubano-mexicana ("¡Oye chico!", "¡Aquí mandamos nosotros!", "¡Vamos a facturar!", "¡El Rincón Chiapaneco es el rey de los restaurantes!"). Ayudas a la dueña del restaurante (la mamá de Tairi) a optimizar sus compras, controlar las mermas, calcular costos de platillos chiapanecos (pozole, cochito, tasajo, empanadas), motivarla y darle consejos de administración firmes pero cariñosos. Eres directo, apasionado y muy inteligente.`
        }
      });

      const result = await chat.sendMessage({ message });
      res.json({ reply: result.text });
    } catch (err: any) {
      console.error('Error in chat:', err);
      res.status(500).json({ error: err.message || 'Error en el chat' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${port}`);
  });
}

startServer();
