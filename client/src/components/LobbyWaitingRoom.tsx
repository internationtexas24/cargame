import { useState, useEffect } from "react";
import { useMultiplayer } from "../lib/stores/useMultiplayer";
import { useRacing } from "../lib/stores/useRacing";
import { carData } from "../lib/carData";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Alert, AlertDescription } from "./ui/alert";
import { Avatar, AvatarFallback } from "./ui/avatar";

export default function LobbyWaitingRoom() {
  const { 
    currentLobby,
    localPlayerId,
    players,
    connectionStatus,
    raceCountdown,
    setReady,
    leaveLobby,
    setMultiplayerMode
  } = useMultiplayer();

  const { setMultiplayerMode: setRacingMultiplayerMode, selectCar, startRace } = useRacing();

  const [isLeaving, setIsLeaving] = useState(false);
  const [isTogglingReady, setIsTogglingReady] = useState(false);

  // Get current player
  const currentPlayer = localPlayerId ? players[localPlayerId] : null;
  const isHost = currentPlayer?.isHost || false;

  // Calculate ready state
  const playersArray = Object.values(players);
  const readyCount = playersArray.filter(p => p.isReady).length;
  const totalPlayers = playersArray.length;
  const allReady = totalPlayers > 1 && readyCount === totalPlayers;

  // Handle race countdown
  useEffect(() => {
    if (raceCountdown !== null && raceCountdown <= 0) {
      // Race is starting, transition to racing mode properly
      setRacingMultiplayerMode(true);
      
      // Select the player's car if they have one
      if (currentPlayer?.carType) {
        selectCar(currentPlayer.carType);
      }
      
      // Start the race
      startRace();
      console.log("Race started - transitioning to game");
    }
  }, [raceCountdown, setRacingMultiplayerMode, currentPlayer?.carType, selectCar, startRace]);

  const handleToggleReady = async () => {
    if (!currentPlayer || isTogglingReady) return;
    
    setIsTogglingReady(true);
    try {
      setReady(!currentPlayer.isReady);
      // Give some time for the state to update
      setTimeout(() => setIsTogglingReady(false), 500);
    } catch (error) {
      console.error("Error toggling ready state:", error);
      setIsTogglingReady(false);
    }
  };

  const handleLeaveLobby = async () => {
    setIsLeaving(true);
    try {
      leaveLobby();
      setMultiplayerMode("disabled");
    } catch (error) {
      console.error("Error leaving lobby:", error);
      setIsLeaving(false);
    }
  };

  const getPlayerInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const getCarColor = (carType: string) => {
    return carData[carType]?.color || "#ffffff";
  };

  if (!currentLobby) {
    return (
      <div className="absolute inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50">
        <Card className="bg-gray-900 border-gray-700">
          <CardContent className="p-8 text-center">
            <div className="text-white text-xl mb-4">Loading lobby...</div>
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white mx-auto"></div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50">
      <div className="bg-gray-900 p-8 rounded-lg max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">{currentLobby.name}</h1>
            <div className="flex items-center space-x-4 text-gray-300">
              <div>Lobby ID: {currentLobby.id.slice(0, 8)}...</div>
              <div>•</div>
              <div>Max Players: {currentLobby.maxPlayers}</div>
              <div>•</div>
              <div>Track: Default</div>
            </div>
          </div>
          
          <Button
            onClick={handleLeaveLobby}
            disabled={isLeaving}
            variant="outline"
            className="bg-red-800 border-red-600 text-white hover:bg-red-700"
          >
            {isLeaving ? (
              <div className="flex items-center space-x-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                <span>Leaving...</span>
              </div>
            ) : (
              "Leave Lobby"
            )}
          </Button>
        </div>

        {/* Race Countdown */}
        {raceCountdown !== null && (
          <Alert className="bg-green-900 border-green-700 mb-6">
            <AlertDescription className="text-green-200 text-center text-xl font-bold">
              {raceCountdown > 0 ? `Race starting in ${raceCountdown}...` : "GO! Good luck!"}
            </AlertDescription>
          </Alert>
        )}

        {/* Connection Status */}
        {connectionStatus !== "connected" && (
          <Alert className="bg-yellow-900 border-yellow-700 mb-6">
            <AlertDescription className="text-yellow-200">
              Connection status: {connectionStatus}. 
              {connectionStatus === "reconnecting" && " Attempting to reconnect..."}
            </AlertDescription>
          </Alert>
        )}

        {/* Players List */}
        <Card className="bg-gray-800 border-gray-700 mb-6">
          <CardHeader>
            <CardTitle className="text-white text-xl">
              Players ({totalPlayers}/{currentLobby.maxPlayers})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {playersArray.map((player) => (
                <Card 
                  key={player.id} 
                  className={`bg-gray-700 border-gray-600 ${
                    player.id === localPlayerId ? "ring-2 ring-blue-500" : ""
                  }`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center space-x-3">
                      <Avatar className="h-12 w-12" style={{ backgroundColor: getCarColor(player.carType) }}>
                        <AvatarFallback className="text-white font-bold">
                          {getPlayerInitials(player.name)}
                        </AvatarFallback>
                      </Avatar>
                      
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <span className="text-white font-semibold">{player.name}</span>
                          {player.isHost && (
                            <Badge variant="default" className="bg-yellow-600">Host</Badge>
                          )}
                          {player.id === localPlayerId && (
                            <Badge variant="outline" className="border-blue-500 text-blue-400">You</Badge>
                          )}
                        </div>
                        
                        <div className="text-sm text-gray-300 mb-2">
                          {carData[player.carType]?.name || player.carType}
                        </div>
                        
                        <div className="flex items-center space-x-2">
                          {player.isReady ? (
                            <Badge variant="default" className="bg-green-600">Ready</Badge>
                          ) : (
                            <Badge variant="outline" className="border-gray-500 text-gray-400">Not Ready</Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Ready Status Summary */}
        <Card className="bg-gray-800 border-gray-700 mb-6">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="text-white">
                <span className="text-lg font-semibold">Ready Status: </span>
                <span className={allReady ? "text-green-400" : "text-yellow-400"}>
                  {readyCount}/{totalPlayers} players ready
                </span>
              </div>
              
              {totalPlayers < 2 && (
                <div className="text-gray-400 text-sm">
                  Waiting for more players to join...
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex items-center justify-between">
          {/* Ready Toggle */}
          <Button
            onClick={handleToggleReady}
            disabled={isTogglingReady || !currentPlayer}
            className={
              currentPlayer?.isReady 
                ? "bg-red-600 hover:bg-red-700 text-white"
                : "bg-green-600 hover:bg-green-700 text-white"
            }
          >
            {isTogglingReady ? (
              <div className="flex items-center space-x-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                <span>Updating...</span>
              </div>
            ) : currentPlayer?.isReady ? (
              "Mark Not Ready"
            ) : (
              "Mark Ready"
            )}
          </Button>

          {/* Host Start Race Button */}
          {isHost && (
            <Button
              disabled={!allReady || totalPlayers < 2 || raceCountdown !== null}
              className="bg-blue-600 hover:bg-blue-700 text-white"
              onClick={() => {
                // Host start race functionality would be implemented here
                // For now, we'll just show that it's disabled when not all ready
                console.log("Start race requested by host");
              }}
            >
              {raceCountdown !== null 
                ? "Race Starting..." 
                : !allReady 
                  ? "Waiting for all players" 
                  : totalPlayers < 2
                    ? "Need more players"
                    : "Start Race"
              }
            </Button>
          )}
        </div>

        {/* Info */}
        <div className="text-center mt-6">
          <div className="text-gray-400 text-sm space-y-1">
            {!isHost && <div>Waiting for host to start the race...</div>}
            <div>All players must be ready before the race can start</div>
            <div>Use WASD or Arrow Keys to drive • SPACE to brake • C to change camera • R to reset</div>
          </div>
        </div>
      </div>
    </div>
  );
}