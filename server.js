const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// Catálogo local direto no servidor (adicione os links que quiser aqui)
const CATALOG = {
    anime: {
        'jujutsu-kaisen': {
            t1: {
                e1: {
                    sources: [
                        {
                            id: 'dub1',
                            label: 'Dublado • PT-BR',
                            url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
                            useProxy: false
                        },
                        {
                            id: 'leg1',
                            label: 'Legendado • Original',
                            url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
                            useProxy: false
                        }
                    ]
                }
            }
        }
    },
    filme: {
        'exemplo-filme': {
            sources: [
                {
                    id: 'dub1',
                    label: 'Dublado • PT-BR',
                    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
                    useProxy: false
                },
                {
                    id: 'leg1',
                    label: 'Legendado • Original',
                    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
                    useProxy: false
                }
            ]
        }
    }
};

function toSlug(value) {
    return String(value || '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', uptime: process.uptime() });
});

app.get('/api/streams', (req, res) => {
    const { id, season = '1', ep = '1', kind = 'anime' } = req.query;

    if (!id) {
        return res.status(400).json({ found: false, error: 'Parâmetro "id" é obrigatório', sources: [] });
    }

    const slug = toSlug(id);
    const sKey = `t${Number(season) || 1}`;
    const eKey = `e${Number(ep) || 1}`;

    let sources = [];

    if (kind === 'filme') {
        sources = CATALOG.filme?.[slug]?.sources || [];
    } else {
        sources = CATALOG.anime?.[slug]?.[sKey]?.[eKey]?.sources || [];
    }

    return res.json({
        found: sources.length > 0,
        slug,
        sources
    });
});

app.get('/api/proxy', async (req, res) => {
    const targetUrl = req.query.url;
    if (!targetUrl) return res.status(400).send('URL ausente');

    try {
        const parsed = new URL(targetUrl);
        const upstream = await fetch(targetUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0',
                'Referer': parsed.origin
            }
        });

        if (!upstream.ok) {
            return res.status(upstream.status).send('Erro no servidor de origem');
        }

        const contentType = upstream.headers.get('content-type');
        if (contentType) res.setHeader('Content-Type', contentType);
        res.setHeader('Access-Control-Allow-Origin', '*');

        const arrayBuf = await upstream.arrayBuffer();
        res.send(Buffer.from(arrayBuf));
    } catch (err) {
        res.status(502).send('Falha no proxy de stream');
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Sokael API rodando na porta ${PORT}`);
});
