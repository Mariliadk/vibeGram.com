# VibeGram browser app

VibeGram is an interactive social feed ranked by a trained Decision Tree Regressor. Switch between Elena (Travel), Giannis (Tech), and Maria (Food) to personalize the ranking; like posts, follow creators, inspect recommendation paths, publish a post with a preset or custom photo, or open Settings for activity and model insights. Travel, food, fitness, wellness, tech, and art posts use curated Unsplash photos. Every generated feed photo is unique and reserved separately from the composer presets; the app also rejects reused custom photo assets. If an image cannot load, its card falls back to a styled category background. The app requires no JavaScript packages.

From the project root, generate the synthetic social dataset and train the model:

```sh
python3 data/generate_data.py
python3 model/train_model.py
```

The generator writes numeric training examples to `data/training_data.csv`, unique sample feed posts to `data/social_posts.json`, and non-overlapping category photo presets to `data/photo_presets.json`. The tree includes the viewer's topic match as a feature, so switching profile changes post predictions and re-ranks the feed. Then start the app server:

```sh
python3 app/server.py
```

Open <http://localhost:8000/>. The server serves this UI at `/`, exposes the trained model and synthetic feed through explicit routes, and disables directory listings. Serving over HTTP is needed because browsers restrict `fetch` when the HTML file is opened directly from disk.
