#!/bin/bash

# Create blog directory if needed
mkdir -p blog

# Function to convert markdown to basic HTML
convert_markdown() {
  local text="$1"

  # Convert headings
  text=$(echo "$text" | sed 's/^## /###HEADING2_START###/'; sed 's/^$/###HEADING2_END###/'; sed 's/^### /###HEADING3_START###/'; sed 's/^$/###HEADING3_END###/')

  # Actually, let's use a simpler approach with awk/sed
  echo "$text"
}

# Function to generate HTML from markdown post
generate_post() {
  local md_file="$1"
  local date=$(grep "^date:" "$md_file" | sed 's/date: //' | head -1)
  local title=$(grep "^title:" "$md_file" | sed 's/^title: "//' | sed 's/"$//')
  local slug=$(basename "$md_file" .md | sed 's/^[0-9-]*-//')
  local html_file="blog/${slug}.html"

  # Extract content (everything after the closing ---)
  local line_num=$(grep -n "^---$" "$md_file" | tail -1 | cut -d: -f1)
  local content=$(tail -n +$((line_num + 1)) "$md_file")

  # Convert markdown to HTML
  local html_content=$(echo "$content" | awk '
    BEGIN { in_list=0; in_para=0 }
    /^$/ {
      if (in_para) { print "</p>"; in_para=0 }
      if (in_list) { print "</ul>"; in_list=0 }
      next
    }
    /^## / {
      if (in_para) { print "</p>"; in_para=0 }
      if (in_list) { print "</ul>"; in_list=0 }
      gsub(/^## /, ""); print "<h2>" $0 "</h2>"; next
    }
    /^### / {
      if (in_para) { print "</p>"; in_para=0 }
      if (in_list) { print "</ul>"; in_list=0 }
      gsub(/^### /, ""); print "<h3>" $0 "</h3>"; next
    }
    /^- / {
      if (!in_list) { print "<ul>"; in_list=1 }
      if (in_para) { print "</p>"; in_para=0 }
      gsub(/^- /, ""); print "<li>" $0 "</li>"; next
    }
    /^\*\*/ {
      gsub(/\*\*/, "<strong>"); next
    }
    /\[.*\]\(.*\)/ {
      gsub(/\[(.*)\]\((.*)\)/, "<a href=\"\2\">\1</a>");
    }
    {
      if (!in_list && NF > 0) {
        if (!in_para) { print "<p>"; in_para=1 }
        print $0
      }
    }
    END {
      if (in_para) print "</p>"
      if (in_list) print "</ul>"
    }
  ')

  cat > "$html_file" << EOF
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>$title - Dental Nurse Training Blog</title>
  <link rel="preconnect" href="https://fonts.googleapis.com"/>
  <link href="https://fonts.googleapis.com/css2?family=Nunito+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet"/>
  <link rel="stylesheet" href="../css/style.css"/>
  <style>
    .blog-hero { background: linear-gradient(135deg, #005A5F 0%, #00747A 100%); padding: 3rem 0 2.5rem; }
    .blog-hero h1 { color: #fff; font-size: clamp(1.6rem, 3.5vw, 2.4rem); margin-bottom: 0.5rem; }
    .blog-hero .meta { color: rgba(255,255,255,0.7); font-size: 0.88rem; }
    .blog-body { max-width: 740px; margin: 0 auto; padding: 3rem 1.5rem 5rem; }
    .blog-body h2 { color: #005A5F; font-size: 1.25rem; margin: 2rem 0 0.6rem; font-weight: 700; }
    .blog-body h3 { color: #1A1A1A; font-size: 1.05rem; margin: 1.5rem 0 0.5rem; font-weight: 700; }
    .blog-body p { line-height: 1.8; color: #3D3D3D; margin-bottom: 1rem; }
    .blog-body ul { margin: 0 0 1rem 1.5rem; line-height: 1.9; color: #3D3D3D; }
    .blog-body li { margin-bottom: 0.3rem; }
    .blog-body strong { color: #1A1A1A; font-weight: 700; }
    .blog-body a { color: #00747A; text-decoration: underline; }
  </style>
</head>
<body>
  <nav class="nav">
    <div class="nav-inner">
      <a href="../index.html" class="nav-logo">
        <img src="https://dentalnurse.training/wp-content/uploads/2023/05/WEBLOGO.png" alt="Dental Nurse Training" style="height:56px" onerror="this.style.display='none';this.nextElementSibling.style.display='block'"/>
        <span class="nav-logo-text" style="display:none">Dental Nurse Training</span>
      </a>
      <div class="nav-right">
        <a href="../blog-posts.html" class="btn btn-outline btn-sm">Blog</a>
      </div>
    </div>
  </nav>

  <div class="blog-hero">
    <div class="container">
      <p class="meta" style="margin-bottom:0.75rem; color:rgba(255,255,255,0.7);">
        <a href="../blog-posts.html" style="color:rgba(255,255,255,0.85); text-decoration:underline;">Blog</a> &rsaquo; Clinical Guidance
      </p>
      <h1 style="color:#fff;">$title</h1>
      <p class="meta" style="color:rgba(255,255,255,0.7);">$date</p>
    </div>
  </div>

  <div class="blog-body">
    $html_content
  </div>

  <footer style="background:var(--teal-dark);color:rgba(255,255,255,0.7);padding:2rem 0 1.5rem;margin-top:3rem">
    <div class="container">
      <p style="font-size:0.76rem;color:rgba(255,255,255,0.35);text-align:center">© 2025 Dental Nurse Training Ltd.</p>
    </div>
  </footer>
</body>
</html>
EOF
  echo "Generated: $html_file"
}

# Generate all posts
for post in _posts/*.md; do
  generate_post "$post"
done
