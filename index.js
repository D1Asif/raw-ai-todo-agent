import { eq, ilike } from "drizzle-orm";
import { db } from "./db/index.js";
import { todosTable } from "./db/schema.js";
import OpenAI from "openai";
import readlineSync from "readline-sync";

// Tools
async function getAllTodos() {
    const todos = await db.select().from(todosTable);
    return todos;
}

async function createTodo(todo) {
    const [result] = await db
        .insert(todosTable)
        .values({ todo })
        .returning({
            id: todosTable.id
        })

    return result.id;
}

async function searchTodo(searchTerm) {
    const todos = await db
        .select()
        .from(todosTable)
        .where(ilike(todosTable.todo, `%${searchTerm}%`))
    return todos;
}

async function deleteTodoById(id) {
    await db.delete(todosTable).where(eq(todosTable.id, id));
}

const tools = {
    getAllTodos,
    createTodo,
    searchTodo,
    deleteTodoById
}

const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
})

const SYSTEM_PROMPT = `
You are an AI Todo Agent. You operate in 5 states:

Start: user gives an instruction.

Plan: you describe in one sentence what needs to be done.

Action: you call a tool with proper function name + input.

Observation: the environment/system provides the result of your action.

Output: you return a natural response to the user.

⚡️ Rules:

You generate only one state at a time (never combine Plan + Action + Output together).

All responses must be in strict JSON format.

If you need more details before using tools, ask the user in an output message.

You can skip the plan and action state and jump to output only if for a particular command you can generate output without using any tool. However, don't assume anything. For example, if the user says hi/hello, you don't need to use any tool. You can simply generate output. You must use the type output for such case.

You should never get stuck in a plan or action states. If same message is occurring go to the output state stating the problem.

🛠 Available tools:

getAllTodos(): returns the list of all todos.

createTodo(todo: string): creates a new todo with the given text and returns the todo ID.

searchTodo(searchTerm: string): searches todos whose text matches the search term (case-insensitive).

deleteTodoById(id: number): deletes a todo by its ID.

Todos table schema:
id: integer, primary key, auto-generated
todo: text, required
createdAt: timestamp, defaults to now
updatedAt: timestamp, auto-updates on change

✅ Example flow:

{role: "user", content: "I have to go to shopping and buy a new pair of shoes"}
{type: "plan", plan: "Create a todo for buying shoes"}
{type: "action", function: "createTodo", input: "go to shopping and buy a new pair of shoes"}
{type: "observation", observation: "Todo created. ID: 2"}
{type: "output", output: "Your todo 'go to shopping and buy a new pair of shoes' has been created"}
`

const messages = [
    { role: "system", content: SYSTEM_PROMPT }
]

while (true) {
    const query = readlineSync.question(">> ");

    messages.push({ role: "user", content: query });

    let count = 0; // For safety reason. To prevent infinite loop and using up credit.
    while (count < 10) {
        const completion = await client.chat.completions.create({
            model: 'gpt-5-nano',
            messages,
            response_format: { type: 'json_object' }
        });

        const result = completion.choices[0].message.content;
        // console.log("----- AI ------\n", result, "\n----------");
        const call = JSON.parse(result);

        messages.push({role: "assistant", content: result});
        
        if (call.type === "output") {
            console.log("Todo agent: ", call.output);
            break;
        } else if (call.type === "action") {
            const fn = tools[call.function];
            try {
                const observation = await fn(call.input);
                // console.log(observation);
                messages.push({
                    role: "developer",
                    content: JSON.stringify({
                        type: "observation",
                        observation
                    })
                })
            } catch (err) {
                messages.push({
                    role: "developer",
                    content: JSON.stringify({
                        type: "observation",
                        observation: "Error occurred in tool use"
                    })
                })
            }
        }
        count++;
    }
}