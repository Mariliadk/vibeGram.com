import argparse
import csv
import json
import math
import random
from pathlib import Path


CATEGORIES = ("travel", "tech", "food", "fitness", "wellness", "art")
PROFILE_INTERESTS = ("travel", "tech", "food")

PHOTO_PRESETS = {
    "travel": (
        ("Coastal road", "photo-1500530855697-b586d89ba3ee"),
        ("Mountain escape", "photo-1501785888041-af3ef285b470"),
    ),
    "food": (
        ("Market lunch", "photo-1540189549336-e6e99c3679fe"),
        ("Dinner together", "photo-1504674900247-0877df9cc836"),
    ),
    "tech": (
        ("On the workbench", "photo-1518770660439-4636190af475"),
        ("Studio session", "photo-1519389950473-47ba0277781c"),
    ),
    "fitness": (
        ("Training room", "photo-1534438327276-14e5300c3a48"),
        ("Morning movement", "photo-1517836357463-d25dfeac3438"),
    ),
    "wellness": (
        ("Mindful moment", "photo-1506126613408-eca07ce68773"),
        ("A softer start", "photo-1545389336-cf090694435e"),
    ),
    "art": (
        ("Gallery afternoon", "photo-1579783902614-a3fb3927b6a5"),
        ("Color study", "photo-1541961017774-22349e4a1262"),
    ),
}

FEED_PHOTOS = {
    "travel": (
        ("Blue water", "photo-1476514525535-07fb3b4ae5f1"),
        ("Mountain trail", "photo-1464822759023-fed622ff2c3b"),
        ("Forest escape", "photo-1469474968028-56623f02e42e"),
        ("Open road", "photo-1500534623283-312aade485b7"),
        ("Coastal afternoon", "photo-1494783367193-149034c05e8f"),
        ("Mountain quiet", "photo-1519681393784-d120267933ba"),
        ("A new perspective", "photo-1530789253388-582c481c54b0"),
        ("Still water", "photo-1470770841072-f978cf4d019e"),
    ),
    "food": (
        ("Fresh from the grill", "photo-1555939594-58d7cb561ad1"),
        ("A colorful bowl", "photo-1512621776951-a57141f2eefd"),
        ("Healthy lunch", "photo-1490645935967-10de6ba17061"),
        ("Seasonal ingredients", "photo-1511690743698-d9d85f2fbf38"),
        ("Market produce", "photo-1466637574441-749b8f19452f"),
        ("A table to share", "photo-1498837167922-ddd27525d352"),
        ("Fresh greens", "photo-1547592180-85f173990554"),
        ("Bright and nourishing", "photo-1546069901-ba9599a7e63c"),
    ),
    "tech": (
        ("Building together", "photo-1516321318423-f06f85e504b3"),
        ("Desk and daylight", "photo-1498050108023-c5249f4df085"),
        ("A little future-facing", "photo-1531297484001-80022131f5a1"),
        ("Ideas in progress", "photo-1485827404703-89b55fcc595e"),
        ("A closer look", "photo-1550751827-4bd374c3f58b"),
        ("Creative collaboration", "photo-1522071820081-009f0129c71c"),
    ),
    "fitness": (
        ("Strength session", "photo-1583454110551-21f2fa2afe61"),
        ("Showing up", "photo-1571019613454-1cb2f99b2d8b"),
        ("Training day", "photo-1546483875-ad9014c88eba"),
        ("Move at your pace", "photo-1534258936925-c58bed479fcb"),
        ("A little stronger", "photo-1526506118085-60ce8714f8c5"),
        ("Consistent effort", "photo-1579758629938-03607ccdbaba"),
        ("Room to move", "photo-1517963628607-235ccdd5476c"),
    ),
    "wellness": (
        ("Walk it out", "photo-1518611012118-696072aa579a"),
        ("A mindful pause", "photo-1544367567-0f2fcb009e0b"),
        ("A moment to reset", "photo-1499209974431-9dddcece7f88"),
        ("Gentle morning light", "photo-1515377905703-c4788e51af15"),
        ("Outside, unhurried", "photo-1470252649378-9c29740c9fa8"),
    ),
    "art": (
        ("Studio details", "photo-1577083552431-6e5fd01aa342"),
        ("Color and canvas", "photo-1561214115-f2f134cc4912"),
        ("A gallery afternoon", "photo-1579783900882-c0d3dad7b119"),
        ("Art in the making", "photo-1549490349-8643362247b5"),
        ("A close study", "photo-1578301978693-85fa9c0320b9"),
        ("Creative practice", "photo-1513364776144-60967b0f800f"),
    ),
}

CREATORS = (
    ("Amara Okafor", "amara.roams", "#bc8764", "travel"),
    ("Elena Petrova", "elenainmotion", "#8d9c7d", "travel"),
    ("Luca Moretti", "lucacodes", "#71869f", "tech"),
    ("Giannis Pappas", "giannis.builds", "#718a8e", "tech"),
    ("Maria Santos", "maria.table", "#b98169", "food"),
    ("Sofia Alvarez", "sofiasupperclub", "#bd9671", "food"),
    ("Ava James", "ava.moves", "#79917f", "fitness"),
    ("Kai Thompson", "kai.trains", "#748d91", "fitness"),
    ("Mina Park", "minaslowdays", "#9d806e", "wellness"),
    ("Noor Ali", "noor.outside", "#a57d8f", "wellness"),
    ("Theo Laurent", "theo.makes", "#9d806e", "art"),
    ("Iris Kim", "iris.studio", "#7d8ca5", "art"),
)

CAPTIONS = {
    "travel": (
        "Took the slower road and found this little piece of quiet.",
        "A window seat, a new city, and absolutely nowhere to rush.",
        "Saving this light for the days that need a little color.",
        "The best plans are sometimes the ones you never made.",
        "A postcard from somewhere that made us stay a little longer.",
    ),
    "tech": (
        "A tiny prototype turned into a weekend project. Sharing the messy middle.",
        "The best feature was the one we almost left out.",
        "Some notes from building things that feel a little more human.",
        "A small tool, one fewer open tab, and a much calmer Monday.",
        "Sketching the next idea before I convince myself it needs a roadmap.",
    ),
    "food": (
        "Market finds, a warm pan, and dinner that took its time.",
        "Made an extra plate because the table always gets bigger.",
        "Testing this one again. The kitchen was very happy about it.",
        "A little comfort food for the in-between kind of evening.",
        "The recipe says serve immediately. The photos took a minute.",
    ),
    "fitness": (
        "A little movement, a lot of fresh air, and a better kind of tired.",
        "Today's win was showing up. The rest was just a bonus.",
        "Found a new route and let the playlist pick the pace.",
        "A few quiet reps before the day got loud.",
        "Consistency looks different every week. Still counts.",
    ),
    "wellness": (
        "A short walk with no destination and nowhere else to be.",
        "A slower morning, a full glass of water, and a little breathing room.",
        "A tiny reset between the busy parts of the day.",
        "Fresh air has a way of making the next step feel lighter.",
        "Making space for rest is part of the practice, too.",
    ),
    "art": (
        "Spent the afternoon chasing this particular shade of blue.",
        "A few layers, a messy desk, and something finally taking shape.",
        "Made room for play and left the plan at home.",
        "The gallery was quiet enough to hear the colors.",
        "Little study from the studio before everything dried.",
    ),
}

HASHTAGS = {
    "travel": ("slowtravel", "hiddenplaces", "weekendaway", "postcards", "takeitoutside", "citynotes"),
    "tech": ("buildinpublic", "indiehacker", "productdesign", "creativecode", "smalltools", "makers"),
    "food": ("homecooking", "marketday", "goodthings", "comfortfood", "seasonaleats", "tableshare"),
    "fitness": ("morningmovement", "strongertogether", "slowprogress", "freshair", "dailypractice", "keepgoing"),
    "wellness": ("mindfulmoments", "selfcare", "slowmorning", "freshair", "wellbeing", "smallresets"),
    "art": ("studiolife", "colorstudy", "makersgonnamake", "galleryday", "creativepractice", "artnotes"),
}


def engagement_rate(
    follower_count: int,
    hashtag_count: int,
    has_media: int,
    posting_hour: int,
    interest_match: int,
    rng: random.Random,
) -> float:
    time_bonus = 1.15 if 17 <= posting_hour <= 21 else 0.45 if 7 <= posting_hour <= 10 else 0.0
    hashtag_effect = 0.34 * min(hashtag_count, 4) - 0.2 * max(hashtag_count - 4, 0)
    audience_effect = -0.68 * (math.log10(follower_count) - 3.0)
    media_effect = 1.1 if has_media else 0.0
    affinity_effect = 1.7 if interest_match else 0.0
    value = (
        2.6
        + time_bonus
        + hashtag_effect
        + audience_effect
        + media_effect
        + affinity_effect
        + rng.gauss(0, 0.65)
    )
    return round(max(0.2, min(15.0, value)), 4)


def make_post(index: int, rng: random.Random, photo_queues: dict) -> dict:
    display_name, handle, avatar_color, category = CREATORS[index % len(CREATORS)]
    if not photo_queues[category]:
        raise ValueError(
            f"Not enough unique {category} photos for {index + 1} feed posts. "
            "Reduce --feed-posts or add more feed photo assets."
        )
    photo_label, photo_id = photo_queues[category].pop()
    follower_count = rng.randint(1200, 98000)
    hashtags = rng.sample(HASHTAGS[category], rng.randint(2, 5))
    has_media = rng.randint(0, 1)
    posting_hour = rng.randint(0, 23)
    engagement = engagement_rate(
        follower_count,
        len(hashtags),
        has_media,
        posting_hour,
        0,
        rng,
    )
    likes = max(12, round(follower_count * engagement / 100 * rng.uniform(0.3, 0.7)))

    return {
        "id": index + 1,
        "display_name": display_name,
        "handle": handle,
        "avatar_color": avatar_color,
        "category": category,
        "visual_label": photo_label,
        "image_url": (
            "https://images.unsplash.com/"
            f"{photo_id}?auto=format&fit=crop&w=900&q=80"
        ),
        "caption": rng.choice(CAPTIONS[category]),
        "hashtags": hashtags,
        "has_media": has_media,
        "follower_count": follower_count,
        "posting_hour": posting_hour,
        "posted": f"{rng.randint(1, 23)}h",
        "likes": likes,
        "comments": max(2, round(likes * rng.uniform(0.04, 0.13))),
    }


def generate_data(
    output: Path,
    feed_output: Path,
    samples: int = 1000,
    feed_posts: int = 36,
    seed: int = 42,
) -> tuple[Path, Path]:
    if samples < 2:
        raise ValueError("samples must be at least 2")
    if feed_posts < 1:
        raise ValueError("feed_posts must be at least 1")

    rng = random.Random(seed)
    feature_names = (
        "follower_count",
        "hashtag_count",
        "has_media",
        "posting_hour",
        "interest_match",
    )

    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow((*feature_names, "engagement_rate"))
        for _ in range(samples):
            category = rng.choice(CATEGORIES)
            interest_match = int(category == rng.choice(PROFILE_INTERESTS))
            follower_count = rng.randint(500, 100000)
            hashtag_count = rng.randint(0, 10)
            has_media = rng.randint(0, 1)
            posting_hour = rng.randint(0, 23)
            rate = engagement_rate(
                follower_count,
                hashtag_count,
                has_media,
                posting_hour,
                interest_match,
                rng,
            )
            writer.writerow(
                (
                    follower_count,
                    hashtag_count,
                    has_media,
                    posting_hour,
                    interest_match,
                    rate,
                )
            )

    photo_queues = {category: list(FEED_PHOTOS[category]) for category in CATEGORIES}
    for queue in photo_queues.values():
        rng.shuffle(queue)
    feed_posts_data = [
        make_post(index, rng, photo_queues) for index in range(feed_posts)
    ]
    feed_output.parent.mkdir(parents=True, exist_ok=True)
    with feed_output.open("w", encoding="utf-8") as file:
        json.dump(feed_posts_data, file, indent=2)
        file.write("\n")

    preset_output = feed_output.with_name("photo_presets.json")
    presets = {
        category: [
            {
                "label": label,
                "image_url": (
                    "https://images.unsplash.com/"
                    f"{photo_id}?auto=format&fit=crop&w=900&q=80"
                ),
            }
            for label, photo_id in PHOTO_PRESETS[category]
        ]
        for category in CATEGORIES
    }
    preset_output.write_text(json.dumps(presets, indent=2) + "\n", encoding="utf-8")

    feed_assets = {post["image_url"].split("?")[0] for post in feed_posts_data}
    preset_assets = {
        preset["image_url"].split("?")[0]
        for category_presets in presets.values()
        for preset in category_presets
    }
    if (
        len(feed_assets) != len(feed_posts_data)
        or len(preset_assets) != sum(map(len, presets.values()))
        or feed_assets & preset_assets
    ):
        raise ValueError("Feed and preset photo assets must all be unique")

    return output, feed_output


def main() -> None:
    project_root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(
        description="Generate synthetic social engagement data and feed posts."
    )
    parser.add_argument("--samples", type=int, default=1000)
    parser.add_argument("--feed-posts", type=int, default=30)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument(
        "--output",
        type=Path,
        default=project_root / "data" / "training_data.csv",
    )
    parser.add_argument(
        "--feed-output",
        type=Path,
        default=project_root / "data" / "social_posts.json",
    )
    args = parser.parse_args()

    data_path, feed_path = generate_data(
        args.output,
        args.feed_output,
        samples=args.samples,
        feed_posts=args.feed_posts,
        seed=args.seed,
    )
    print(f"Generated {args.samples} training rows in {data_path}")
    print(f"Generated {args.feed_posts} synthetic social posts in {feed_path}")
    print(f"Generated unique category photo presets in {feed_path.with_name('photo_presets.json')}")


if __name__ == "__main__":
    main()
