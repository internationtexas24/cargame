import { useState, useEffect } from "react";
import { useRacing } from "../lib/stores/useRacing";
import { useMultiplayer } from "../lib/stores/useMultiplayer";
import { carData } from "../lib/carData";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { Badge } from "./ui/badge";
import CreateLobby from "./CreateLobby";
import BrowseLobby from "./BrowseLobby";
import LobbyWaitingRoom from "./LobbyWaitingRoom";

type LobbyMenuMode = "main" | "singleplayer" | "multiplayer" | "create" | "browse" | "waiting";

export default function LobbyMenu() {
  const { selectCar, startRace } = useRacing();
  const { 
    connectionStatus, 
    currentLobby, 
    multiplayerMode,
    setMultiplayerMode,
    connect,
    disconnect
  } = useMultiplayer();

  const [mode, setMode] = useState<LobbyMenuMode>("main");
  const [selectedTab, setSelectedTab] = useState<"create" | "browse">("browse");

  // Handle navigation based on multiplayer state
  useEffect(() => {
    if (currentLobby && multiplayerMode !== "disabled") {
      setMode("waiting");
    } else if (multiplayerMode !== "disabled" && connectionStatus === "connected") {
      setMode("multiplayer");
    } else if (multiplayerMode === "disabled") {
      setMode(mode === "waiting" || mode === "multiplayer" || mode === "create" || mode === "browse" ? "main" : mode);
    }
  }, [currentLobby, multiplayerMode, connectionStatus]);

  const handleSinglePlayer = () => {
    setMode("singleplayer");
    setMultiplayerMode("disabled");
  };

  const handleMultiplayer = () => {
    setMultiplayerMode("joining");
    connect();
    setMode("multiplayer");
  };

  const handleBackToMain = () => {
    setMode("main");
    if (multiplayerMode !== "disabled") {
      disconnect();
    }
  };

  const handleCarSelect = (carType: string) => {
    selectCar(carType);
    startRace();
  };

  const getConnectionStatusBadge = () => {
    switch (connectionStatus) {
      case "connected":
        return <Badge variant="default" className="bg-green-600">Connected</Badge>;
      case "connecting":
        return <Badge variant="secondary">Connecting...</Badge>;
      case "reconnecting":
        return <Badge variant="secondary">Reconnecting...</Badge>;
      case "error":
        return <Badge variant="destructive">Connection Error</Badge>;
      default:
        return <Badge variant="outline">Disconnected</Badge>;
    }
  };

  // Main menu - choose between single player and multiplayer
  if (mode === "main") {
    return (
      <div className="absolute inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50">
        <div className="bg-gray-900 p-8 rounded-lg max-w-4xl w-full mx-4">
          <h1 className="text-4xl font-bold text-white text-center mb-8">
            Racing Championship
          </h1>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Single Player */}
            <Card className="bg-gray-800 border-gray-700 hover:border-blue-500 transition-colors cursor-pointer">
              <CardHeader>
                <CardTitle className="text-white text-2xl text-center">Single Player</CardTitle>
              </CardHeader>
              <CardContent className="text-center">
                <div className="text-gray-300 mb-6">
                  <div className="text-lg mb-2">Race against AI opponents</div>
                  <div className="text-sm">• Quick race start</div>
                  <div className="text-sm">• Practice mode</div>
                  <div className="text-sm">• Local leaderboards</div>
                </div>
                <Button 
                  onClick={handleSinglePlayer}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white text-lg py-3"
                >
                  Start Single Player
                </Button>
              </CardContent>
            </Card>

            {/* Multiplayer */}
            <Card className="bg-gray-800 border-gray-700 hover:border-green-500 transition-colors cursor-pointer">
              <CardHeader>
                <CardTitle className="text-white text-2xl text-center">Multiplayer</CardTitle>
              </CardHeader>
              <CardContent className="text-center">
                <div className="text-gray-300 mb-6">
                  <div className="text-lg mb-2">Race against other players</div>
                  <div className="text-sm">• Create custom lobbies</div>
                  <div className="text-sm">• Join public races</div>
                  <div className="text-sm">• Real-time competition</div>
                </div>
                <Button 
                  onClick={handleMultiplayer}
                  className="w-full bg-green-600 hover:bg-green-700 text-white text-lg py-3"
                  disabled={connectionStatus === "connecting"}
                >
                  {connectionStatus === "connecting" ? "Connecting..." : "Start Multiplayer"}
                </Button>
              </CardContent>
            </Card>
          </div>

          <div className="text-center mt-8">
            <div className="text-gray-400 text-sm">
              Use WASD or Arrow Keys to drive • SPACE to brake • C to change camera • R to reset
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Single player car selection
  if (mode === "singleplayer") {
    return (
      <div className="absolute inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50">
        <div className="bg-gray-900 p-8 rounded-lg max-w-6xl w-full mx-4">
          <div className="flex items-center justify-between mb-8">
            <Button 
              onClick={handleBackToMain}
              variant="outline"
              className="bg-gray-800 border-gray-600 text-white hover:bg-gray-700"
            >
              ← Back
            </Button>
            <h1 className="text-4xl font-bold text-white">Select Your Car</h1>
            <div className="w-20"></div> {/* Spacer for centering */}
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Object.entries(carData).map(([key, car]) => (
              <Card key={key} className="bg-gray-800 border-gray-700 hover:border-blue-500 transition-colors cursor-pointer">
                <CardHeader>
                  <CardTitle className="text-white text-xl">{car.name}</CardTitle>
                </CardHeader>
                <CardContent className="text-gray-300">
                  <div className="space-y-2 mb-4">
                    <div>Top Speed: {car.maxSpeed} mph</div>
                    <div>Acceleration: {car.acceleration}/10</div>
                    <div>Handling: {car.handling}/10</div>
                    <div>Weight: {car.weight} lbs</div>
                  </div>
                  
                  <Button 
                    onClick={() => handleCarSelect(key)}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    Select {car.name}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Multiplayer lobby interface
  if (mode === "multiplayer") {
    return (
      <div className="absolute inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50">
        <div className="bg-gray-900 p-8 rounded-lg max-w-6xl w-full mx-4 max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-8">
            <Button 
              onClick={handleBackToMain}
              variant="outline"
              className="bg-gray-800 border-gray-600 text-white hover:bg-gray-700"
            >
              ← Back to Main Menu
            </Button>
            
            <h1 className="text-4xl font-bold text-white">Multiplayer Lobbies</h1>
            
            <div className="flex items-center space-x-2">
              {getConnectionStatusBadge()}
            </div>
          </div>

          <Tabs value={selectedTab} onValueChange={(value) => setSelectedTab(value as "create" | "browse")}>
            <TabsList className="grid w-full grid-cols-2 mb-6 bg-gray-800">
              <TabsTrigger value="browse" className="data-[state=active]:bg-gray-700 text-white">
                Browse Lobbies
              </TabsTrigger>
              <TabsTrigger value="create" className="data-[state=active]:bg-gray-700 text-white">
                Create Lobby
              </TabsTrigger>
            </TabsList>

            <TabsContent value="browse" className="space-y-4">
              <BrowseLobby />
            </TabsContent>

            <TabsContent value="create" className="space-y-4">
              <CreateLobby />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    );
  }

  // Lobby waiting room
  if (mode === "waiting") {
    return <LobbyWaitingRoom />;
  }

  // Fallback
  return null;
}