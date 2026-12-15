import hashlib
import os
import random
from dotenv import load_dotenv
from supabase import create_client, Client

load_dotenv()

url = os.environ.get("SUPABASE_URL")
key = os.environ.get("SUPABASE_KEY")

if not url or not key:
    raise ValueError("Missing SUPABASE_URL or SUPABASE_KEY in .env")

supabase: Client = create_client(url, key)


def anonymize_user(raw_user_id: str) -> str:
    return hashlib.sha256(raw_user_id.encode("utf-8")).hexdigest()[:16]


def seed_products():
    products = [
        {
            "sku": "SKU-101",
            "name": "Apex Trail Running Shoes",
            "category": "Footwear",
            "price": 2499,
            "delivery_days": 4,
            "size_chart_available": False,
        },
        {
            "sku": "SKU-102",
            "name": "PulseFit AMOLED Smartwatch",
            "category": "Electronics",
            "price": 3999,
            "delivery_days": 6,
            "size_chart_available": True,
        },
        {
            "sku": "SKU-103",
            "name": "AeroWeave Everyday Backpack",
            "category": "Accessories",
            "price": 1499,
            "delivery_days": 2,
            "size_chart_available": True,
        },
        {
            "sku": "SKU-104",
            "name": "HydroShield Insulated Flask 1L",
            "category": "Home & Lifestyle",
            "price": 899,
            "delivery_days": 3,
            "size_chart_available": True,
        },
    ]
    supabase.table("products").upsert(products).execute()
    print(f"Seeded {len(products)} products.")


def seed_feedback():
    feedback_rows = [
        {"sku": "SKU-101", "source": "review", "feedback_text": "Runs one size smaller than usual, no clear size chart on page.", "detected_theme": "Spec_Confusion"},
        {"sku": "SKU-101", "source": "chat_transcript", "feedback_text": "Customer asked if UK 9 fits wide feet before dropping off.", "detected_theme": "Spec_Confusion"},
        {"sku": "SKU-101", "source": "support_ticket", "feedback_text": "Requested exchange due to tight toe box; sizing guidance unclear.", "detected_theme": "Spec_Confusion"},
        {"sku": "SKU-102", "source": "review", "feedback_text": "Took 6 days to dispatch and delivery estimate kept shifting.", "detected_theme": "Shipping_Shock"},
        {"sku": "SKU-102", "source": "chat_transcript", "feedback_text": "User checked delivery pincode multiple times and abandoned cart.", "detected_theme": "Shipping_Shock"},
        {"sku": "SKU-103", "source": "support_ticket", "feedback_text": "UPI collect request timed out twice during final checkout.", "detected_theme": "Payment_Failure"},
        {"sku": "SKU-104", "source": "review", "feedback_text": "Order placed yesterday, tracking still shows label created only.", "detected_theme": "Post_Purchase_Anxiety"},
    ]
    supabase.table("customer_feedback").insert(feedback_rows).execute()
    print(f"Seeded {len(feedback_rows)} feedback records.")


def seed_sessions(count: int = 80):
    archetypes = [
        {
            "friction_type": "None",
            "funnel_stage": "purchased",
            "dwell_seconds": (45, 140),
            "spec_backtracks": (0, 1),
            "pincode_checks": (0, 1),
            "payment_retries": (0, 0),
            "payment_error_code": None,
            "friction_score": (5, 25),
            "skus": ["SKU-103", "SKU-104", "SKU-102"],
        },
        {
            "friction_type": "Spec_Confusion",
            "funnel_stage": "abandoned",
            "dwell_seconds": (150, 320),
            "spec_backtracks": (4, 9),
            "pincode_checks": (0, 1),
            "payment_retries": (0, 0),
            "payment_error_code": None,
            "friction_score": (72, 92),
            "skus": ["SKU-101"],
        },
        {
            "friction_type": "Shipping_Shock",
            "funnel_stage": "abandoned",
            "dwell_seconds": (90, 220),
            "spec_backtracks": (0, 2),
            "pincode_checks": (3, 7),
            "payment_retries": (0, 0),
            "payment_error_code": None,
            "friction_score": (68, 88),
            "skus": ["SKU-102", "SKU-101"],
        },
        {
            "friction_type": "Payment_Failure",
            "funnel_stage": "payment",
            "dwell_seconds": (120, 260),
            "spec_backtracks": (0, 2),
            "pincode_checks": (1, 2),
            "payment_retries": (2, 4),
            "payment_error_code": "ERR_UPI_TIMEOUT",
            "friction_score": (80, 98),
            "skus": ["SKU-103", "SKU-102", "SKU-101"],
        },
    ]

    rows = []
    for i in range(count):
        arch = random.choice(archetypes)
        rows.append({
            "anon_user_hash": anonymize_user(f"user_{i+1}"),
            "sku": random.choice(arch["skus"]),
            "funnel_stage": arch["funnel_stage"],
            "dwell_seconds": random.randint(*arch["dwell_seconds"]),
            "spec_backtracks": random.randint(*arch["spec_backtracks"]),
            "pincode_checks": random.randint(*arch["pincode_checks"]),
            "payment_retries": random.randint(*arch["payment_retries"]),
            "payment_error_code": arch["payment_error_code"],
            "friction_score": random.randint(*arch["friction_score"]),
            "friction_type": arch["friction_type"],
        })

    supabase.table("customer_sessions").insert(rows).execute()
    print(f"Seeded {len(rows)} customer sessions.")


if __name__ == "__main__":
    seed_products()
    seed_feedback()
    seed_sessions(80)
    print("Done! Check Table Editor in Supabase.")