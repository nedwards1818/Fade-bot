const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: "*",
  methods: ["GET", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));
app.options("*", cors());
app.use(express.json());

// Health check
app.get("/", (req, res) => {
  res.json({ status: "FadeBot proxy running" });
});

// oEmbed proxy — fetches tweet text from Twitter's free oEmbed API
app.get("/oembed", async (req, res) => {
  const { url } = req.query;

  if (!url) {
    return res.status(400).json({ error: "Missing tweet URL" });
  }

  // Only allow twitter.com / x.com URLs
  if (!/https?:\/\/(www\.)?(twitter\.com|x\.com)\//i.test(url)) {
    return res.status(400).json({ error: "Only Twitter/X URLs are supported" });
  }

  try {
    const oembedUrl = `https://publish.twitter.com/oembed?url=${encodeURIComponent(url)}&omit_script=true`;
    const response = await fetch(oembedUrl);

    if (!response.ok) {
      return res.status(502).json({ error: "Twitter oEmbed request failed" });
    }

    const data = await response.json();

    // Extract plain text from the HTML embed
    const match = data.html?.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    if (!match) {
      return res.status(502).json({ error: "Could not parse tweet text" });
    }

    const tweetText = match[1]
      .replace(/<a[^>]*>([^<]*)<\/a>/gi, "$1")
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();

    res.json({ text: tweetText, author: data.author_name });
  } catch (err) {
    console.error("oEmbed error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.listen(PORT, () => {
  console.log(`FadeBot proxy running on port ${PORT}`);
});
