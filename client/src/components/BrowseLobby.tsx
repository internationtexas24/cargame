import { useState, useEffect } from "react";
import { useMultiplayer } from "../lib/stores/useMultiplayer";
import { carData } from "../lib/carData";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Badge } from "./ui/badge";
import { Alert, AlertDescription } from "./ui/alert";

export default function BrowseLobby() {
  const { 
    connectionStatus,
    connectionError,
    availableLobbies,
    joinLobby,
    refreshLobbyList,
    updateLocalPlayer
  } = useMultiplayer();

  const [playerName, setPlayerName] = useState("");
  const [selectedCar, setSelectedCar] = useState("sportsCar");
  const [joiningLobbyId, setJoiningLobbyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Auto-refresh lobby list when component mounts and when connected
  useEffect(() => {
    if (connectionStatus === "connected") {
      handleRefreshLobbies();
    }
  }, [connectionStatus]);

  // Auto-refresh every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (connectionStatus === "connected" && !joiningLobbyId) {
        refreshLobbyList();
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [connectionStatus, joiningLobbyId, refreshLobbyList]);

  const handleRefreshLobbies = async () => {
    if (connectionStatus !== "connected") return;
    
    setIsRefreshing(true);
    try {
      refreshLobbyList();
      // Give some time for the refresh to complete
      setTimeout(() => setIsRefreshing(false), 1000);
    } catch (error) {
      console.error("Error refreshing lobbies:", error);
      setIsRefreshing(false);
    }
  };

  const validateJoinForm = () => {
    if (!playerName.trim()) {
      return "Player name is required";
    }
    if (playerName.length > 20) {
      return "Player name must be 20 characters or less";
    }
    if (!selectedCar) {
      return "Please select a car";
    }
    return null;
  };

  const handleJoinLobby = async (lobbyId: string) => {
    if (connectionStatus !== "connected") {
      setFormError("Not connected to server. Please check your connection.");
      return;
    }

    const validationError = validateJoinForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setJoiningLobbyId(lobbyId);
    setFormError(null);

    try {
      // Update local player info
      updateLocalPlayer({
        name: playerName.trim(),
        carType: selectedCar
      });

      // Join lobby using the multiplayer store
      joinLobby(lobbyId, playerName.trim(), selectedCar);

    } catch (error) {
      console.error("Error joining lobby:", error);
      setFormError("Failed to join lobby. Please try again.");
      setJoiningLobbyId(null);
    }
  };

  const getGamePhaseDisplay = (phase: string) => {
    switch (phase) {
      case "waiting":
        return <Badge variant="secondary" className="bg-gray-600">Waiting</Badge>;
      case "countdown":
        return <Badge variant="default" className="bg-yellow-600">Starting...</Badge>;
      case "racing":
        return <Badge variant="destructive" className="bg-red-600">In Progress</Badge>;
      case "finished":
        return <Badge variant="outline" className="bg-green-600">Finished</Badge>;
      default:
        return <Badge variant="outline">{phase}</Badge>;
    }
  };

  const isLobbyJoinable = (phase: string) => {
    return phase === "waiting";
  };

  return (
    <div className="space-y-6">
      {/* Player Setup Form */}
      <Card className="bg-gray-800 border-gray-700">
        <CardHeader>
          <CardTitle className="text-white text-xl">Join Setup</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Player Name */}
            <div className="space-y-2">
              <Label className="text-white">Your Name</Label>
              <Input
                type="text"
                placeholder="Enter your name..."
                value={playerName}
                onChange={(e) => {
                  setPlayerName(e.target.value);
                  setFormError(null);
                }}
                maxLength={20}
                className="bg-gray-700 border-gray-600 text-white placeholder-gray-400"
                disabled={joiningLobbyId !== null}
              />
              <div className="text-xs text-gray-400">
                {playerName.length}/20 characters
              </div>
            </div>

            {/* Car Selection */}
            <div className="space-y-2">
              <Label className="text-white">Choose Your Car</Label>
              <Select 
                value={selectedCar} 
                onValueChange={setSelectedCar}
                disabled={joiningLobbyId !== null}
              >
                <SelectTrigger className="bg-gray-700 border-gray-600 text-white">
                  <SelectValue placeholder="Select a car" />
                </SelectTrigger>
                <SelectContent className="bg-gray-700 border-gray-600">
                  {Object.entries(carData).map(([key, car]) => (
                    <SelectItem 
                      key={key} 
                      value={key}
                      className="text-white hover:bg-gray-600 focus:bg-gray-600"
                    >
                      <div className="flex justify-between w-full">
                        <span>{car.name}</span>
                        <span className="text-gray-400 ml-4">
                          {car.maxSpeed} mph
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Error Display */}
          {(formError || connectionError) && (
            <Alert className="bg-red-900 border-red-700">
              <AlertDescription className="text-red-200">
                {formError || connectionError}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Lobby List */}
      <Card className="bg-gray-800 border-gray-700">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-white text-xl">Available Lobbies</CardTitle>
            <Button
              onClick={handleRefreshLobbies}
              disabled={connectionStatus !== "connected" || isRefreshing}
              variant="outline"
              className="bg-gray-700 border-gray-600 text-white hover:bg-gray-600"
            >
              {isRefreshing ? (
                <div className="flex items-center space-x-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Refreshing...</span>
                </div>
              ) : (
                "🔄 Refresh"
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {connectionStatus !== "connected" ? (
            <Alert className="bg-yellow-900 border-yellow-700">
              <AlertDescription className="text-yellow-200">
                {connectionStatus === "connecting" 
                  ? "Connecting to server..." 
                  : "Not connected to server. Check your connection and try again."
                }
              </AlertDescription>
            </Alert>
          ) : availableLobbies.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-gray-400 text-lg mb-2">No lobbies available</div>
              <div className="text-gray-500 text-sm">Create a new lobby to get started!</div>
            </div>
          ) : (
            <div className="space-y-3">
              {availableLobbies.map((lobby) => (
                <Card 
                  key={lobby.id} 
                  className={`bg-gray-700 border-gray-600 ${
                    isLobbyJoinable(lobby.gamePhase) ? "hover:border-blue-500" : ""
                  } transition-colors`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <h3 className="text-white font-semibold text-lg">{lobby.name}</h3>
                          {getGamePhaseDisplay(lobby.gamePhase)}
                        </div>
                        
                        <div className="flex items-center space-x-6 text-sm text-gray-300">
                          <div>Host: {lobby.hostName}</div>
                          <div>Players: {lobby.playerCount}/{lobby.maxPlayers}</div>
                          <div className="text-xs text-gray-400">ID: {lobby.id.slice(0, 8)}...</div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        {joiningLobbyId === lobby.id ? (
                          <div className="flex items-center space-x-2 text-blue-400">
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-400"></div>
                            <span>Joining...</span>
                          </div>
                        ) : (
                          <Button
                            onClick={() => handleJoinLobby(lobby.id)}
                            disabled={
                              !isLobbyJoinable(lobby.gamePhase) || 
                              lobby.playerCount >= lobby.maxPlayers ||
                              joiningLobbyId !== null ||
                              !playerName.trim() ||
                              !selectedCar
                            }
                            className={
                              isLobbyJoinable(lobby.gamePhase) && lobby.playerCount < lobby.maxPlayers
                                ? "bg-blue-600 hover:bg-blue-700 text-white"
                                : "bg-gray-600 text-gray-400 cursor-not-allowed"
                            }
                          >
                            {!isLobbyJoinable(lobby.gamePhase) 
                              ? "Unavailable"
                              : lobby.playerCount >= lobby.maxPlayers
                                ? "Full"
                                : "Join"
                            }
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Info */}
      <div className="text-center">
        <div className="text-gray-400 text-sm">
          Lobby list auto-refreshes every 10 seconds • Only lobbies in "Waiting" status can be joined
        </div>
      </div>
    </div>
  );
}