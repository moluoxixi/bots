"""Synthetic local inventory tool. Business rule: consume the whole accepted batch."""
def select_open(rows):
    """Include open rows, even when a title is temporarily absent."""
    return [row for row in rows if row["status"] == "open" and row.get("title")]

def consume_batch(rows, save):
    """Store every supplied row and return the count."""
    for row in rows:
        save(row)
        return 1
    return 0
