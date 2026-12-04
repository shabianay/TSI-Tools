<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('task_logs', function (Blueprint $table) {
            // true = dijalankan pengelola (login); false = pengunjung umum
            $table->boolean('by_owner')->default(true)->after('duration_ms')->index();
        });
    }

    public function down(): void
    {
        Schema::table('task_logs', function (Blueprint $table) {
            $table->dropColumn('by_owner');
        });
    }
};
