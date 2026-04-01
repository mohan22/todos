const todoForm = document.getElementById("todo-form");
const todoInput = document.getElementById("todo-input");
const todoList = document.getElementById("todo-list");
const emptyState = document.getElementById("empty-state");
const todoCount = document.getElementById("todo-count");
const formError = document.getElementById("form-error");

function showError(message) {
  formError.textContent = message;
  formError.hidden = false;
}

function clearError() {
  formError.hidden = true;
  formError.textContent = "";
}

function formatTimestamp(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Saved just now";
  }

  return `Created ${date.toLocaleString()}`;
}

function updateSummary(todos) {
  const total = todos.length;
  todoCount.textContent = `${total} item${total === 1 ? "" : "s"}`;
  emptyState.hidden = total > 0;
}

function createTodoElement(todo) {
  const item = document.createElement("li");
  item.className = `todo-item${todo.completed ? " completed" : ""}`;
  item.dataset.todoId = String(todo.id);

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "todo-checkbox";
  checkbox.checked = todo.completed;
  checkbox.setAttribute("aria-label", `Mark ${todo.title} complete`);

  const content = document.createElement("div");
  content.className = "todo-content";

  const title = document.createElement("p");
  title.className = "todo-title";
  title.textContent = todo.title;

  const meta = document.createElement("p");
  meta.className = "todo-meta";
  meta.textContent = formatTimestamp(todo.created_at);

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "delete-button";
  deleteButton.textContent = "Delete";

  checkbox.addEventListener("change", async () => {
    checkbox.disabled = true;

    try {
      await fetchJson(`/api/todos/${todo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: checkbox.checked }),
      });
      await loadTodos();
    } catch (error) {
      checkbox.checked = !checkbox.checked;
      showError(error.message);
    } finally {
      checkbox.disabled = false;
    }
  });

  deleteButton.addEventListener("click", async () => {
    deleteButton.disabled = true;

    try {
      await fetchJson(`/api/todos/${todo.id}`, { method: "DELETE" });
      await loadTodos();
    } catch (error) {
      deleteButton.disabled = false;
      showError(error.message);
    }
  });

  content.append(title, meta);
  item.append(checkbox, content, deleteButton);
  return item;
}

function renderTodos(todos) {
  todoList.innerHTML = "";
  todos.forEach((todo) => {
    todoList.appendChild(createTodoElement(todo));
  });
  updateSummary(todos);
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Something went wrong.");
  }

  return data;
}

async function loadTodos() {
  try {
    clearError();
    const todos = await fetchJson("/api/todos");
    renderTodos(todos);
  } catch (error) {
    showError(error.message);
  }
}

todoForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const title = todoInput.value.trim();
  if (!title) {
    showError("Please enter a todo title.");
    return;
  }

  try {
    clearError();
    await fetchJson("/api/todos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    todoInput.value = "";
    todoInput.focus();
    await loadTodos();
  } catch (error) {
    showError(error.message);
  }
});

loadTodos();
