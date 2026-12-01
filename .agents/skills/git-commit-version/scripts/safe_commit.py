import sys
import os
import subprocess
import re


def run_command(command, shell=False):
    result = subprocess.run(command, capture_output=True, shell=shell)
    stdout = result.stdout.decode("utf-8", errors="ignore")
    stderr = result.stderr.decode("utf-8", errors="ignore")
    return result.returncode, stdout, stderr


def print_warning(message):
    print("=" * 60)
    print("WARNING: SAFETY CHECK FAILED!")
    print("=" * 60)
    print(message)
    print("=" * 60)


def load_blocked_company_names():
    terms = []
    env_val = os.environ.get("BLOCKED_COMPANY_NAMES", "")
    if os.path.exists(".env"):
        with open(".env", "r", encoding="utf-8", errors="ignore") as f:
            for raw_line in f:
                line = raw_line.strip()
                if line.startswith("BLOCKED_COMPANY_NAMES="):
                    env_val = line.split("=", 1)[1].strip().strip("\"'")
    if env_val:
        terms = [t.strip() for t in env_val.split(",") if t.strip()]
    return terms


def main():
    if len(sys.argv) < 2:
        print("Usage: python safe_commit.py <commit_message> [--breaking]")
        sys.exit(1)

    commit_msg = sys.argv[1]
    is_breaking = "--breaking" in sys.argv or commit_msg.startswith("!")

    # Format the commit message
    if is_breaking:
        if not commit_msg.startswith("!"):
            commit_msg = f"! {commit_msg}"

    # 1. Check if .env is tracked by Git
    returncode, stdout, stderr = run_command(["git", "ls-files", "--error-unmatch", ".env"])
    if returncode == 0:
        print_warning(
            "The sensitive file '.env' is being tracked by Git!\n"
            "Please remove it from tracking first: git rm --cached .env"
        )
        sys.exit(1)

    # 2. Get all staged files
    returncode, stdout, stderr = run_command(["git", "diff", "--cached", "--name-only"])
    if returncode != 0:
        print(f"Error running git diff: {stderr}")
        sys.exit(1)

    staged_files = stdout.strip().splitlines()
    if not staged_files:
        print("No staged changes to commit.")
        sys.exit(0)

    # 3. Check staged changes for secrets, absolute paths, company names, and external web URLs
    failures = []

    abs_path_pattern = re.compile(r"[a-zA-Z]:[/\\]Users[/\\][a-zA-Z0-9_\-\.]+", re.IGNORECASE)

    secret_patterns = [
        re.compile(r"GEMINI_API_KEY\s*=\s*[\"'](AQ\.[a-zA-Z0-9_\-]+)[\"']", re.IGNORECASE),
        re.compile(r"api_key\s*=\s*[\"'](AQ\.[a-zA-Z0-9_\-]+)[\"']", re.IGNORECASE),
        re.compile(r"AIzaSy[a-zA-Z0-9_\-]{20,}"),
        re.compile(r"-----BEGIN (?:RSA |EC )?PRIVATE KEY-----"),
    ]

    # External web addresses (http/https/www), excluding localhost / 127.0.0.1
    web_url_pattern = re.compile(
        r"\b(?:https?://(?!(?:localhost|127\.0\.0\.1)\b)[^\s\"')>\]`]+|www\.[a-zA-Z0-9\-]+\.[a-zA-Z]{2,}[^\s\"')>\]`]*)",
        re.IGNORECASE,
    )

    blocked_companies = load_blocked_company_names()
    company_patterns = [
        re.compile(rf"\b{re.escape(name)}\b", re.IGNORECASE) for name in blocked_companies
    ]

    for comp_pat in company_patterns:
        if comp_pat.search(commit_msg):
            failures.append(f"Blocked company name found in commit message: '{commit_msg}'")
    if web_url_pattern.search(commit_msg):
        failures.append(f"External web address found in commit message: '{commit_msg}'")

    binary_exts = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico", ".avif", ".pdf", ".woff", ".woff2"}

    for file in staged_files:
        if not os.path.exists(file):
            continue
        _, ext = os.path.splitext(file.lower())
        if ext in binary_exts:
            continue

        # Skip scanning safe_commit.py regex literals for PRIVATE KEY / AIzaSy
        is_self = file.replace("\\", "/").endswith("skills/git-commit-version/scripts/safe_commit.py")

        code, diff_out, _ = run_command(["git", "diff", "--cached", file])
        if code != 0:
            continue

        added_lines = [
            line[1:]
            for line in diff_out.splitlines()
            if line.startswith("+") and not line.startswith("+++")
        ]

        for line in added_lines:
            if abs_path_pattern.search(line):
                failures.append(f"Absolute path found in {file} (added line: {line.strip()})")

            if not is_self:
                for pattern in secret_patterns:
                    if pattern.search(line):
                        failures.append(
                            f"Potential hardcoded API key or secret found in {file} (added line: {line.strip()})"
                        )

                url_match = web_url_pattern.search(line)
                if url_match:
                    failures.append(
                        f"External web address '{url_match.group(0)}' found in {file} (added line: {line.strip()})"
                    )

            for comp_pat in company_patterns:
                if comp_pat.search(line):
                    failures.append(
                        f"Blocked company name found in {file} (added line: {line.strip()})"
                    )

    if failures:
        print_warning("\n".join(failures))
        print("Commit aborted. Please fix the issues above and try again.")
        sys.exit(1)

    print("Safety checks passed successfully.")
    print(f"Running git commit with message: '{commit_msg}'")

    code, out, err = run_command(["git", "commit", "-m", commit_msg])
    if code == 0:
        print(out)
        print("Commit successful!")
    else:
        print(f"Commit failed:\n{err}\n{out}")
        sys.exit(code)


if __name__ == "__main__":
    main()
