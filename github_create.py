import os
import urllib.request
import urllib.error
import json
import ssl

def main():
    token = os.environ.get("GITHUB_TOKEN")
    if not token:
        print("GITHUB_TOKEN is not set.")
        return
        
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    
    headers = {
        "Authorization": f"token {token}",
        "Accept": "application/vnd.github.v3+json",
        "User-Agent": "Antigravity-Agent"
    }
    
    # 1. Create Repo
    repo_data = {
        "name": "open-radio-interferometer",
        "description": "An open source, transparent laboratory for radio interferometry (FX correlator, calibration, direct DFT imaging)",
        "private": False,
        "has_issues": True
    }
    
    print("Creating repository...")
    req = urllib.request.Request(
        "https://api.github.com/user/repos",
        data=json.dumps(repo_data).encode("utf-8"),
        headers=headers,
        method="POST"
    )
    
    try:
        with urllib.request.urlopen(req, context=ctx) as f:
            print("Repo created:", f.status)
    except urllib.error.HTTPError as e:
        if e.code == 422:
            print("Repo might already exist. Ignoring.")
        else:
            print(f"Failed to create repo: {e.code} {e.read().decode()}")
            
    # 2. Add Deploy Key
    with open(".git/deploy_key.pub", "r") as f:
        pub_key = f.read().strip()
        
    key_data = {
        "title": "Antigravity Deploy Key",
        "key": pub_key,
        "read_only": False
    }
    
    print("Uploading deploy key...")
    req = urllib.request.Request(
        "https://api.github.com/repos/lorenhey/open-radio-interferometer/keys",
        data=json.dumps(key_data).encode("utf-8"),
        headers=headers,
        method="POST"
    )
    
    try:
        with urllib.request.urlopen(req, context=ctx) as f:
            print("Deploy key added:", f.status)
    except urllib.error.HTTPError as e:
        if e.code == 422:
            print("Key might already exist.")
        else:
            print(f"Failed to add key: {e.code} {e.read().decode()}")

if __name__ == "__main__":
    main()
