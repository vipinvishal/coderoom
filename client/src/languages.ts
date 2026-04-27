export interface LangDef { id: string; label: string }

export const DEFAULT_LANG = 'javascript';

export const LANGUAGES: LangDef[] = [
  { id: 'javascript', label: 'JavaScript' },
  { id: 'typescript', label: 'TypeScript' },
  { id: 'python',     label: 'Python'     },
  { id: 'java',       label: 'Java'       },
  { id: 'cpp',        label: 'C++'        },
  { id: 'c',          label: 'C'          },
  { id: 'go',         label: 'Go'         },
  { id: 'rust',       label: 'Rust'       },
  { id: 'ruby',       label: 'Ruby'       },
  { id: 'php',        label: 'PHP'        },
  { id: 'swift',      label: 'Swift'      },
  { id: 'kotlin',     label: 'Kotlin'     },
  { id: 'csharp',     label: 'C#'         },
  { id: 'html',       label: 'HTML'       },
  { id: 'css',        label: 'CSS'        },
  { id: 'sql',        label: 'SQL'        },
  { id: 'json',       label: 'JSON'       },
  { id: 'markdown',   label: 'Markdown'   },
  { id: 'shell',      label: 'Shell/Bash' },
];

export const SAMPLE_CODES: Record<string, string> = {
  javascript:
`// JavaScript — Click ▶ Run to execute
function greet(name) {
  return \`Hello, \${name}! Welcome to CodeRoom.\`;
}

const nums = [1, 2, 3, 4, 5];
console.log(greet("World"));
console.log("Doubled:", nums.map(n => n * 2));
`,

  typescript:
`// TypeScript
interface User {
  name: string;
  age: number;
}

function greet(user: User): string {
  return \`Hello, \${user.name}! Age: \${user.age}\`;
}

const user: User = { name: "World", age: 25 };
console.log(greet(user));
`,

  python:
`# Python
def greet(name: str) -> str:
    return f"Hello, {name}! Welcome to CodeRoom."

nums = [1, 2, 3, 4, 5]
doubled = [n * 2 for n in nums]

print(greet("World"))
print("Doubled:", doubled)
`,

  java:
`// Java
public class Main {
    static String greet(String name) {
        return "Hello, " + name + "! Welcome to CodeRoom.";
    }

    public static void main(String[] args) {
        System.out.println(greet("World"));

        int[] nums = {1, 2, 3, 4, 5};
        for (int n : nums) System.out.print(n * 2 + " ");
        System.out.println();
    }
}
`,

  cpp:
`// C++
#include <iostream>
#include <vector>
#include <string>

std::string greet(const std::string& name) {
    return "Hello, " + name + "! Welcome to CodeRoom.";
}

int main() {
    std::cout << greet("World") << std::endl;

    std::vector<int> nums = {1, 2, 3, 4, 5};
    for (int n : nums) std::cout << n * 2 << " ";
    std::cout << std::endl;
    return 0;
}
`,

  c:
`// C
#include <stdio.h>

void greet(const char* name) {
    printf("Hello, %s! Welcome to CodeRoom.\\n", name);
}

int main() {
    greet("World");

    int nums[] = {1, 2, 3, 4, 5};
    for (int i = 0; i < 5; i++) printf("%d ", nums[i] * 2);
    printf("\\n");
    return 0;
}
`,

  go:
`// Go
package main

import "fmt"

func greet(name string) string {
    return fmt.Sprintf("Hello, %s! Welcome to CodeRoom.", name)
}

func main() {
    fmt.Println(greet("World"))

    nums := []int{1, 2, 3, 4, 5}
    doubled := make([]int, len(nums))
    for i, n := range nums {
        doubled[i] = n * 2
    }
    fmt.Println("Doubled:", doubled)
}
`,

  rust:
`// Rust
fn greet(name: &str) -> String {
    format!("Hello, {}! Welcome to CodeRoom.", name)
}

fn main() {
    println!("{}", greet("World"));

    let nums = vec![1, 2, 3, 4, 5];
    let doubled: Vec<i32> = nums.iter().map(|n| n * 2).collect();
    println!("Doubled: {:?}", doubled);
}
`,

  ruby:
`# Ruby
def greet(name)
  "Hello, #{name}! Welcome to CodeRoom."
end

nums = [1, 2, 3, 4, 5]
doubled = nums.map { |n| n * 2 }

puts greet("World")
puts "Doubled: #{doubled.join(', ')}"
`,

  php:
`<?php
// PHP
function greet(string $name): string {
    return "Hello, {$name}! Welcome to CodeRoom.";
}

$nums = [1, 2, 3, 4, 5];
$doubled = array_map(fn($n) => $n * 2, $nums);

echo greet("World") . "\\n";
echo "Doubled: " . implode(", ", $doubled) . "\\n";
`,

  swift:
`// Swift
func greet(_ name: String) -> String {
    return "Hello, \\(name)! Welcome to CodeRoom."
}

let nums = [1, 2, 3, 4, 5]
let doubled = nums.map { $0 * 2 }

print(greet("World"))
print("Doubled:", doubled)
`,

  kotlin:
`// Kotlin
fun greet(name: String): String =
    "Hello, $name! Welcome to CodeRoom."

fun main() {
    println(greet("World"))

    val nums = listOf(1, 2, 3, 4, 5)
    val doubled = nums.map { it * 2 }
    println("Doubled: $doubled")
}
`,

  csharp:
`// C#
using System;
using System.Linq;

class Program {
    static string Greet(string name) =>
        $"Hello, {name}! Welcome to CodeRoom.";

    static void Main() {
        Console.WriteLine(Greet("World"));

        var nums = new[] { 1, 2, 3, 4, 5 };
        var doubled = nums.Select(n => n * 2);
        Console.WriteLine("Doubled: " + string.Join(", ", doubled));
    }
}
`,

  html:
`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>CodeRoom</title>
  <style>
    body { font-family: sans-serif; padding: 2rem; background: #f5f5f5; }
    h1   { color: #3b82f6; }
    .card { background: white; border-radius: 8px; padding: 1.5rem; max-width: 400px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Hello, CodeRoom!</h1>
    <p>Edit this HTML and collaborate in real-time.</p>
  </div>
</body>
</html>
`,

  css:
`:root {
  --primary: #3b82f6;
  --bg:      #0f0f0f;
  --text:    #e5e5e5;
}

body {
  background: var(--bg);
  color: var(--text);
  font-family: 'Inter', sans-serif;
  padding: 2rem;
}

.card {
  background: #1a1a1a;
  border: 1px solid #2e2e2e;
  border-radius: 8px;
  padding: 1.5rem;
  max-width: 400px;
}

.card h1 { color: var(--primary); margin-bottom: 0.5rem; }
`,

  sql:
`-- SQL
CREATE TABLE users (
  id     INTEGER PRIMARY KEY,
  name   TEXT NOT NULL,
  email  TEXT UNIQUE NOT NULL,
  joined DATE DEFAULT CURRENT_DATE
);

INSERT INTO users (name, email) VALUES
  ('Alice', 'alice@example.com'),
  ('Bob',   'bob@example.com');

SELECT name, email, joined
FROM   users
ORDER  BY joined DESC;
`,

  json:
`{
  "app": "CodeRoom",
  "version": "1.0.0",
  "description": "Real-time collaborative code editor",
  "features": [
    "Monaco Editor",
    "Yjs CRDT sync",
    "Multi-language support",
    "Live cursor tracking"
  ],
  "stack": {
    "frontend": "React + Vite",
    "backend": "Node.js + Socket.io",
    "sync": "Yjs"
  }
}
`,

  markdown:
`# Welcome to CodeRoom 🚀

A **real-time collaborative** code editor for teams.

## Features

- Live cursor tracking with user names
- Conflict-free editing via Yjs CRDT
- Multi-language syntax highlighting
- Run JavaScript directly in the browser

## Getting Started

1. Share the room link with your team
2. Everyone edits the same document simultaneously
3. Changes sync in under **100ms**

> "Collaboration is the best way to write code."
`,

  shell:
`#!/bin/bash
# Shell Script

greet() {
  local name="$1"
  echo "Hello, \${name}! Welcome to CodeRoom."
}

nums=(1 2 3 4 5)

greet "World"

echo -n "Doubled: "
for n in "\${nums[@]}"; do
  echo -n "$((n * 2)) "
done
echo
`,
};

export const SAMPLE_VALUES = new Set(Object.values(SAMPLE_CODES));
