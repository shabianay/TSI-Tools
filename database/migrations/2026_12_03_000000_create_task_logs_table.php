<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('task_logs', function (Blueprint $table) {
            $table->id();
            $table->string('tool', 64)->index();
            $table->string('file_name');
            $table->unsignedInteger('file_count')->default(1);
            $table->unsignedBigInteger('size_before')->nullable();
            $table->unsignedBigInteger('size_after')->nullable();
            // success | failed | original (hasil lebih besar, file asli dikembalikan)
            $table->string('status', 16)->index();
            $table->text('message')->nullable();
            $table->unsignedInteger('duration_ms')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('task_logs');
    }
};
