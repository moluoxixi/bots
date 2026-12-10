"""Synthetic inventory lookup. Keep the first occurrence and input request order."""
def lookup(records, requests):
    return [next((price for key, price in records if key == request), None)
            for request in requests]

def inputs():
    records = [(f"item-{index}", index) for index in range(3200)]
    records += [("item-1", -1)]
    requests = [f"item-{(index * 7) % 3500}" for index in range(1200)]
    return records, requests
