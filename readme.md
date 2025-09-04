# AI Todo Agent

An AI-powered CLI agent for managing todos using **Node.js**, **Drizzle ORM**, and **OpenAI GPT-5 Nano**. The agent can **create, list, search, and delete todos** via natural language commands.

---

## Features

- Conversational AI interface for todo management
- CRUD operations:
  - Create todo
  - List all todos
  - Search todos (case-insensitive)
  - Delete todo by ID
- Step-by-step planning, action, and output states
- JSON-based communication for structured AI actions

---

## Todos Table Schema

- `id`: integer, primary key, auto-generated  
- `todo`: text, required  
- `createdAt`: timestamp, defaults to now  
- `updatedAt`: timestamp, auto-updates on change  

---