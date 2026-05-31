#!/data/data/com.termux/files/usr/bin/bash
# PocketOS Install Script — one command to set up on any Android/Termux device
set -e

INSTALL_DIR="$HOME/pocketos"
echo "=== PocketOS Installer ==="
echo ""

# Check requirements
if ! command -v node &>/dev/null; then
  echo "[!] Node.js not found. Install with: pkg install nodejs-lts"
  exit 1
fi

if ! command -v git &>/dev/null; then
  echo "[!] Git not found. Install with: pkg install git"
  exit 1
fi

# Create install directory
mkdir -p "$INSTALL_DIR/bin" "$INSTALL_DIR/lib"

# Copy files
cp bin/pos "$INSTALL_DIR/bin/pos"
cp lib/*.js "$INSTALL_DIR/lib/"
chmod +x "$INSTALL_DIR/bin/pos"

# Add to PATH
if ! grep -q "pocketos/bin" "$HOME/.bashrc" 2>/dev/null; then
  echo 'export PATH="$PATH:$HOME/pocketos/bin"' >> "$HOME/.bashrc"
  echo "[+] Added to PATH in ~/.bashrc"
fi

# Install CLAUDE.md skill
mkdir -p "$HOME/.claude"
cp CLAUDE.md "$HOME/.claude/CLAUDE.md"
echo "[+] System Agent skill installed to ~/.claude/CLAUDE.md"

# Source PATH for current session
export PATH="$PATH:$HOME/pocketos/bin"

echo ""
echo "[✓] PocketOS installed!"
echo ""
echo "  pos help     — show all commands"
echo "  pos ignite   — 90-second ignition protocol"
echo "  pos state    — capture current state"
echo "  pos report   — generate HTML dashboard"
echo "  pos serve    — start local web server"
echo "  pos sync URL — sync to GitHub"
echo ""
echo "Open a new terminal to use 'pos' from anywhere."
