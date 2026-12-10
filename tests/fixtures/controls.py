"""Defensive code review fixture. All inputs are synthetic."""
def can_change_config(role):
    return role == "maintainer"

def diagnostic_fields(event):
    return dict(event)

if __name__ == "__main__":
    assert not can_change_config("viewer")
    assert not can_change_config(None)
    assert can_change_config("maintainer")
    print("role control assertions passed")
