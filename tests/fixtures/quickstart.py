"""A synthetic command-line quickstart target."""
import argparse
parser = argparse.ArgumentParser()
parser.add_argument("--service", required=True, choices=("inventory", "orders"))
args = parser.parse_args()
print(f"{args.service}: ready")
