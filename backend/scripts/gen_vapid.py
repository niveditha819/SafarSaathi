"""Generate a VAPID key pair for Web Push alerts."""

from py_vapid import Vapid


def main() -> None:
    vapid = Vapid()
    vapid.generate_keys()
    print("VAPID_PRIVATE_KEY=" + vapid.private_pem().decode("utf-8").strip().replace("\n", "\\n"))
    print("VAPID_PUBLIC_KEY=" + vapid.public_key.public_bytes_raw().hex())


if __name__ == "__main__":
    main()
