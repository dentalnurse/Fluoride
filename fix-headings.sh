#!/bin/bash

for file in blog/*.html; do
  # Replace ### headings with <h3> tags
  sed -i 's/^###\([^#]\)/    <h3>\1/g' "$file"
  sed -i 's/^###$/    <\/h3>/g' "$file"
  
  # Replace ## headings with <h2> tags  
  sed -i 's/^##\([^#]\)/    <h2>\1/g' "$file"
  sed -i 's/^##$/    <\/h2>/g' "$file"
  
  # Wrap plain text paragraphs in <p> tags (simple approach)
  sed -i '/^[A-Za-z]/s/^\([^<]\)/    <p>\1/' "$file"
  
  echo "Fixed: $file"
done
