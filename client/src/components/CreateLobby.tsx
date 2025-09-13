import { useState } from "react";
import { useMultiplayer } from "../lib/stores/useMultiplayer";
import { carData } from "../lib/carData";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Alert, AlertDescription } from "./ui/alert";

export default function CreateLobby() {
  const { 
    connectionStatus, 
    connectionError,
    createLobby,
    updateLocalPlayer 
  } = useMultiplayer();

  const [formData, setFormData] = useState({
    lobbyName: "",
    playerName: "",
    carType: "sportsCar",
    maxPlayers: 4
  });
  
  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleInputChange = (field: string, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setFormError(null);
  };

  const validateForm = () => {
    if (!formData.lobbyName.trim()) {
      return "Lobby name is required";
    }
    if (formData.lobbyName.length > 50) {
      return "Lobby name must be 50 characters or less";
    }
    if (!formData.playerName.trim()) {
      return "Player name is required";
    }
    if (formData.playerName.length > 20) {
      return "Player name must be 20 characters or less";
    }
    if (!formData.carType) {
      return "Please select a car";
    }
    if (formData.maxPlayers < 2 || formData.maxPlayers > 8) {
      return "Max players must be between 2 and 8";
    }
    return null;
  };

  const handleCreateLobby = async () => {
    if (connectionStatus !== "connected") {
      setFormError("Not connected to server. Please check your connection.");
      return;
    }

    const validationError = validateForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setIsCreating(true);
    setFormError(null);

    try {
      // Update local player info
      updateLocalPlayer({
        name: formData.playerName.trim(),
        carType: formData.carType
      });

      // Create lobby using the multiplayer store
      createLobby(formData.lobbyName.trim(), formData.maxPlayers);

    } catch (error) {
      console.error("Error creating lobby:", error);
      setFormError("Failed to create lobby. Please try again.");
      setIsCreating(false);
    }
  };

  // Reset creating state when connection changes
  useState(() => {
    if (connectionStatus !== "connected" && isCreating) {
      setIsCreating(false);
    }
  }, [connectionStatus]);

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="text-white text-2xl">Create New Lobby</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Lobby Name */}
        <div className="space-y-2">
          <Label className="text-white">Lobby Name</Label>
          <Input
            type="text"
            placeholder="Enter lobby name..."
            value={formData.lobbyName}
            onChange={(e) => handleInputChange("lobbyName", e.target.value)}
            maxLength={50}
            className="bg-gray-700 border-gray-600 text-white placeholder-gray-400"
            disabled={isCreating}
          />
          <div className="text-xs text-gray-400">
            {formData.lobbyName.length}/50 characters
          </div>
        </div>

        {/* Player Name */}
        <div className="space-y-2">
          <Label className="text-white">Your Name</Label>
          <Input
            type="text"
            placeholder="Enter your name..."
            value={formData.playerName}
            onChange={(e) => handleInputChange("playerName", e.target.value)}
            maxLength={20}
            className="bg-gray-700 border-gray-600 text-white placeholder-gray-400"
            disabled={isCreating}
          />
          <div className="text-xs text-gray-400">
            {formData.playerName.length}/20 characters
          </div>
        </div>

        {/* Car Selection */}
        <div className="space-y-2">
          <Label className="text-white">Choose Your Car</Label>
          <Select 
            value={formData.carType} 
            onValueChange={(value) => handleInputChange("carType", value)}
            disabled={isCreating}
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
                      {car.maxSpeed} mph • {car.acceleration}/10 accel
                    </span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Max Players */}
        <div className="space-y-2">
          <Label className="text-white">Max Players</Label>
          <Select 
            value={formData.maxPlayers.toString()} 
            onValueChange={(value) => handleInputChange("maxPlayers", parseInt(value))}
            disabled={isCreating}
          >
            <SelectTrigger className="bg-gray-700 border-gray-600 text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-gray-700 border-gray-600">
              {[2, 3, 4, 5, 6, 7, 8].map((num) => (
                <SelectItem 
                  key={num} 
                  value={num.toString()}
                  className="text-white hover:bg-gray-600 focus:bg-gray-600"
                >
                  {num} Players
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Error Display */}
        {(formError || connectionError) && (
          <Alert className="bg-red-900 border-red-700">
            <AlertDescription className="text-red-200">
              {formError || connectionError}
            </AlertDescription>
          </Alert>
        )}

        {/* Connection Status Info */}
        {connectionStatus !== "connected" && (
          <Alert className="bg-yellow-900 border-yellow-700">
            <AlertDescription className="text-yellow-200">
              {connectionStatus === "connecting" 
                ? "Connecting to server..." 
                : "Not connected to server. Check your connection and try again."
              }
            </AlertDescription>
          </Alert>
        )}

        {/* Create Button */}
        <Button
          onClick={handleCreateLobby}
          disabled={connectionStatus !== "connected" || isCreating}
          className="w-full bg-green-600 hover:bg-green-700 text-white text-lg py-3"
        >
          {isCreating ? (
            <div className="flex items-center space-x-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              <span>Creating Lobby...</span>
            </div>
          ) : (
            "Create Lobby"
          )}
        </Button>

        {/* Info */}
        <div className="text-center">
          <div className="text-gray-400 text-sm">
            You will automatically join the lobby as the host after creation.
          </div>
        </div>
      </CardContent>
    </Card>
  );
}