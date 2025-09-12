import { useRacing } from "../lib/stores/useRacing";
import { useAudio } from "../lib/stores/useAudio";
import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";
import { formatTime } from "../lib/physics";

export default function GameUI() {
  const { 
    gamePhase, 
    currentLap, 
    totalLaps, 
    currentTime, 
    bestLapTime, 
    speed,
    pauseGame,
    resumeGame,
    resetRace,
    backToMenu
  } = useRacing();
  
  const { isMuted, toggleMute } = useAudio();

  if (gamePhase === 'paused') {
    return (
      <div className="absolute inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50">
        <Card className="bg-gray-900 border-gray-700">
          <CardContent className="p-8 text-center">
            <h2 className="text-3xl font-bold text-white mb-6">Game Paused</h2>
            <div className="space-y-4">
              <Button onClick={resumeGame} className="w-full bg-blue-600 hover:bg-blue-700">
                Resume Race
              </Button>
              <Button onClick={resetRace} className="w-full bg-yellow-600 hover:bg-yellow-700">
                Restart Race
              </Button>
              <Button onClick={backToMenu} className="w-full bg-red-600 hover:bg-red-700">
                Back to Menu
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (gamePhase === 'finished') {
    return (
      <div className="absolute inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50">
        <Card className="bg-gray-900 border-gray-700">
          <CardContent className="p-8 text-center">
            <h2 className="text-3xl font-bold text-white mb-6">Race Finished!</h2>
            <div className="text-white space-y-2 mb-6">
              <div>Final Time: {formatTime(currentTime)}</div>
              <div>Best Lap: {bestLapTime > 0 ? formatTime(bestLapTime) : "N/A"}</div>
            </div>
            <div className="space-y-4">
              <Button onClick={resetRace} className="w-full bg-blue-600 hover:bg-blue-700">
                Race Again
              </Button>
              <Button onClick={backToMenu} className="w-full bg-red-600 hover:bg-red-700">
                Back to Menu
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <>
      {/* Top HUD */}
      <div className="absolute top-4 left-4 right-4 z-40 flex justify-between items-start">
        <Card className="bg-black bg-opacity-80 border-gray-600">
          <CardContent className="p-4">
            <div className="text-white space-y-1">
              <div className="text-2xl font-bold">Lap: {currentLap}/{totalLaps}</div>
              <div className="text-lg">Time: {formatTime(currentTime)}</div>
              <div className="text-sm text-gray-300">
                Best: {bestLapTime > 0 ? formatTime(bestLapTime) : "N/A"}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex space-x-2">
          <Button 
            onClick={toggleMute}
            variant="outline"
            className="bg-black bg-opacity-80 border-gray-600 text-white hover:bg-gray-800"
          >
            {isMuted ? "🔇" : "🔊"}
          </Button>
          <Button 
            onClick={pauseGame}
            variant="outline"
            className="bg-black bg-opacity-80 border-gray-600 text-white hover:bg-gray-800"
          >
            ⏸️
          </Button>
        </div>
      </div>

      {/* Bottom HUD - Speedometer */}
      <div className="absolute bottom-4 right-4 z-40">
        <Card className="bg-black bg-opacity-80 border-gray-600">
          <CardContent className="p-4">
            <div className="text-white text-center">
              <div className="text-3xl font-bold">{Math.round(speed)}</div>
              <div className="text-sm text-gray-300">MPH</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Controls reminder */}
      <div className="absolute bottom-4 left-4 z-40">
        <Card className="bg-black bg-opacity-80 border-gray-600">
          <CardContent className="p-3">
            <div className="text-white text-xs space-y-1">
              <div>WASD: Drive</div>
              <div>SPACE: Brake</div>
              <div>C: Camera</div>
              <div>R: Reset</div>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
