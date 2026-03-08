<?php

namespace App\Http\Controllers;

use App\Models\Event;
use Illuminate\Http\Request;

class EventController extends Controller
{
    private function userId()
    {
        return auth()->id();
    }

    public function index(Request $request)
    {
        $query = Event::where('user_id', $this->userId());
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
            'name'  => 'required|string|max:255',
            'start' => 'required|date_format:H:i,H:i:s',
            'end'   => 'required|date_format:H:i,H:i:s',
            'color' => 'required|string|max:20',
            'date'  => 'required|date',
        ]);

        // Обрезаем секунды если они есть
        $data['start'] = substr($data['start'], 0, 5);
        $data['end']   = substr($data['end'], 0, 5);

        $event = Event::create([
            ...$data,
            'user_id' => $this->userId(),
        ]);

        return response()->json($event, 201);
    }

    public function update(Request $request, Event $event)
    {
        if ($event->user_id !== $this->userId()) {
            return response()->json(['error' => 'Forbidden'], 403);
        }

        $data = $request->validate([
            'name'  => 'sometimes|string|max:255',
            'start' => 'sometimes|date_format:H:i,H:i:s',
            'end'   => 'sometimes|date_format:H:i,H:i:s',
            'color' => 'sometimes|string|max:20',
        ]);

        // Обрезаем секунды если они есть
        if (isset($data['start'])) $data['start'] = substr($data['start'], 0, 5);
        if (isset($data['end']))   $data['end']   = substr($data['end'], 0, 5);

        $event->update($data);
        return response()->json($event);
    }
    public function destroy(Event $event)
    {
        if ($event->user_id !== $this->userId()) {
            return response()->json(['error' => 'Forbidden'], 403);
        }

        $event->delete();
        return response()->json(null, 204);
    }
}
