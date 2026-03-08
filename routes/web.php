<?php

use App\Http\Controllers\Auth\AuthenticatedSessionController;
use App\Http\Controllers\ProfileController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\EventController;

Route::get('/', function () {
    return redirect('/login');
});

Route::get('/planner', function () {
    return view('planner');
})->middleware('auth')->name('planner');

// API роуты через web middleware — сессия работает
Route::middleware('auth')->prefix('api')->group(function () {
    Route::apiResource('tasks',  TaskController::class);
    Route::apiResource('events', EventController::class);
});
Route::get('/api/test-auth', function() {
    return response()->json([
        'auth_id'   => auth()->id(),
        'logged_in' => auth()->check(),
    ]);
});
Route::patch('/profile', [ProfileController::class, 'update'])->middleware('auth');
Route::post('/logout', [AuthenticatedSessionController::class, 'destroy'])->name('logout');

require __DIR__.'/auth.php';
