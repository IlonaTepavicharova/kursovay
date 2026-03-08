<?php

namespace App\Http\Controllers;

use App\Models\Task;
use Illuminate\Http\Request;

class TaskController extends Controller
{
    private function userId()
    {
        return auth()->id();
    }

    public function index(Request $request)
    {
        $query = Task::where('user_id', $this->userId());
        if ($request->has('month')) {
            $query->whereRaw("DATE_FORMAT(date, '%Y-%m') = ?", [$request->month]);
        }
        if ($request->has('date')) {
            $query->whereDate('date', $request->date);
        }
        return response()->json($query->get());
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'text' => 'required|string|max:255',
            'date' => 'required|date',
            'done' => 'boolean',
        ]);

        $task = Task::create([
            ...$data,
            'user_id' => $this->userId(),
        ]);

        return response()->json($task, 201);
    }

    public function update(Request $request, Task $task)
    {
        if ($task->user_id !== $this->userId()) {
            return response()->json(['error' => 'Forbidden'], 403);
        }

        $data = $request->validate([
            'text' => 'sometimes|string|max:255',
            'done' => 'sometimes|boolean',
        ]);

        $task->update($data);
        return response()->json($task);
    }

    public function destroy(Task $task)
    {
        if ($task->user_id !== $this->userId()) {
            return response()->json(['error' => 'Forbidden'], 403);
        }

        $task->delete();
        return response()->json(null, 204);
    }
}
