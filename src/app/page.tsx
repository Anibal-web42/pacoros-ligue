"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Trophy, Calendar, Edit2, Save, X, Plus, Trash2 } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from '@/components/ui/skeleton';

type Player = { id: number; name: string };
type Match = { id: number; homeId: number; awayId: number; homeGoals: number | null; awayGoals: number | null; round: 'Ida' | 'Vuelta' };
type Standing = {
  id: number;
  name: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
};

const LoadingSkeleton = () => (
    <div className="min-h-screen bg-background p-4 flex items-center justify-center">
        <div className="max-w-6xl w-full mx-auto">
            <Card className="shadow-lg">
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <Skeleton className="h-8 w-1/2" />
                        <Skeleton className="h-10 w-32" />
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="space-y-6">
                        <div className="p-4 bg-muted rounded-lg space-y-3">
                            <Skeleton className="h-6 w-40" />
                            <div className="flex gap-2">
                                <Skeleton className="h-10 flex-1" />
                                <Skeleton className="h-10 w-28" />
                            </div>
                        </div>
                        <Skeleton className="h-10 w-72 border-b" />
                        <div className="overflow-x-auto">
                            <div className="space-y-2">
                                <Skeleton className="h-12 w-full" />
                                <Skeleton className="h-10 w-full" />
                                <Skeleton className="h-10 w-full" />
                                <Skeleton className="h-10 w-full" />
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    </div>
);

export default function LigaManagerPage() {
    const [players, setPlayers] = useState<Player[]>([]);
    const [matches, setMatches] = useState<Match[]>([]);
    const [newPlayerName, setNewPlayerName] = useState('');
    const [editingMatch, setEditingMatch] = useState<number | null>(null);
    const [activeTab, setActiveTab] = useState('tabla');
    const [loading, setLoading] = useState(true);
    const { toast } = useToast();

    const saveData = useCallback((newPlayers: Player[], newMatches: Match[]) => {
        try {
            localStorage.setItem('liga-players', JSON.stringify(newPlayers));
            localStorage.setItem('liga-matches', JSON.stringify(newMatches));
        } catch (error) {
            console.error('Error al guardar:', error);
            toast({
                variant: "destructive",
                title: "Error",
                description: "No se pudieron guardar los datos.",
            });
        }
    }, [toast]);
    
    useEffect(() => {
        try {
            const playersResult = localStorage.getItem('liga-players');
            const matchesResult = localStorage.getItem('liga-matches');

            if (playersResult) setPlayers(JSON.parse(playersResult));
            if (matchesResult) setMatches(JSON.parse(matchesResult));
        } catch (error) {
            console.log('No hay datos previos o están corruptos, iniciando nueva liga');
            setPlayers([]);
            setMatches([]);
        } finally {
            setLoading(false);
        }
    }, []);

    const generateMatches = useCallback((playerList: Player[]): Match[] => {
        if (playerList.length < 2) return [];
        const allMatches: Match[] = [];
        let matchId = 1;
        for (let round = 0; round < 2; round++) {
            for (let i = 0; i < playerList.length; i++) {
                for (let j = i + 1; j < playerList.length; j++) {
                    allMatches.push({
                        id: matchId++,
                        homeId: round === 0 ? playerList[i].id : playerList[j].id,
                        awayId: round === 0 ? playerList[j].id : playerList[i].id,
                        homeGoals: null,
                        awayGoals: null,
                        round: round === 0 ? 'Ida' : 'Vuelta'
                    });
                }
            }
        }
        return allMatches;
    }, []);

    const handleAddPlayer = () => {
        if (newPlayerName.trim() === '') return;
        if (players.some(p => p.name.toLowerCase() === newPlayerName.trim().toLowerCase())) {
            toast({ variant: "destructive", title: "Error", description: "Este jugador ya existe." });
            return;
        }

        const newPlayers = [...players, { id: Date.now(), name: newPlayerName.trim() }];
        const newMatches = generateMatches(newPlayers);
        setPlayers(newPlayers);
        setMatches(newMatches);
        setNewPlayerName('');
        saveData(newPlayers, newMatches);
        toast({ title: "Éxito", description: `Jugador "${newPlayerName.trim()}" agregado.` });
    };

    const handleRemovePlayer = (playerId: number) => {
        const newPlayers = players.filter(p => p.id !== playerId);
        const newMatches = generateMatches(newPlayers);
        setPlayers(newPlayers);
        setMatches(newMatches);
        saveData(newPlayers, newMatches);
        toast({ title: "Éxito", description: "Jugador eliminado y calendario regenerado." });
    };
    
    const handleUpdateMatch = (matchId: number, homeGoalsStr: string, awayGoalsStr: string) => {
        const homeGoals = parseInt(homeGoalsStr, 10);
        const awayGoals = parseInt(awayGoalsStr, 10);

        if (isNaN(homeGoals) || isNaN(awayGoals) || homeGoals < 0 || awayGoals < 0) {
            toast({ variant: "destructive", title: "Error", description: "El resultado debe ser un número positivo." });
            return
        }

        const newMatches = matches.map(m =>
            m.id === matchId ? { ...m, homeGoals, awayGoals } : m
        );
        setMatches(newMatches);
        saveData(players, newMatches);
        setEditingMatch(null);
    };

    const standings = useMemo<Standing[]>(() => {
        const standingsMap = new Map<number, Standing>(
            players.map(player => [
                player.id,
                { id: player.id, name: player.name, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, goalDiff: 0, points: 0 }
            ])
        );

        matches.forEach(match => {
            if (match.homeGoals === null || match.awayGoals === null) return;
            const home = standingsMap.get(match.homeId);
            const away = standingsMap.get(match.awayId);
            if (!home || !away) return;

            home.played++;
            away.played++;
            home.goalsFor += match.homeGoals;
            home.goalsAgainst += match.awayGoals;
            away.goalsFor += match.awayGoals;
            away.goalsAgainst += match.homeGoals;

            if (match.homeGoals > match.awayGoals) {
                home.won++;
                home.points += 3;
                away.lost++;
            } else if (match.homeGoals < match.awayGoals) {
                away.won++;
                away.points += 3;
                home.lost++;
            } else {
                home.drawn++;
                away.drawn++;
                home.points += 1;
                away.points += 1;
            }
        });

        const standings = Array.from(standingsMap.values());
        standings.forEach(s => { s.goalDiff = s.goalsFor - s.goalsAgainst; });

        return standings.sort((a, b) => {
            if (b.points !== a.points) return b.points - a.points;
            if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
            return b.goalsFor - a.goalsFor;
        });
    }, [players, matches]);
    
    const getPlayerName = useCallback((playerId: number) => {
        return players.find(p => p.id === playerId)?.name || 'Desconocido';
    }, [players]);

    const handleResetLeague = () => {
        setPlayers([]);
        setMatches([]);
        localStorage.removeItem('liga-players');
        localStorage.removeItem('liga-matches');
        toast({ title: "Liga Reiniciada", description: "Todos los datos han sido borrados." });
    };

    if (loading) return <LoadingSkeleton />;

    return (
        <main className="min-h-screen bg-background p-4 sm:p-6 md:p-8">
            <div className="max-w-6xl mx-auto">
                <Card className="shadow-lg border-2 border-border">
                    <CardHeader>
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <Trophy className="w-8 h-8 text-yellow-500" />
                                <CardTitle className="text-3xl font-bold font-headline">Round Robin Ranker</CardTitle>
                            </div>
                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <Button variant="destructive"><Trash2 />Reiniciar Liga</Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                    <AlertDialogHeader>
                                        <AlertDialogTitle>¿Estás seguro de reiniciar la liga?</AlertDialogTitle>
                                        <AlertDialogDescription>Esta acción es irreversible y borrará todos los jugadores y resultados.</AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                        <AlertDialogAction onClick={handleResetLeague}>Reiniciar</AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        </div>
                        <CardDescription>Sistema de liga Todos contra Todos (Ida y Vuelta)</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="mb-8 p-4 bg-muted/50 rounded-lg border">
                            <h3 className="text-lg font-semibold mb-3">Agregar Jugador</h3>
                            <div className="flex gap-2">
                                <Input
                                    type="text"
                                    value={newPlayerName}
                                    onChange={(e) => setNewPlayerName(e.target.value)}
                                    onKeyPress={(e) => e.key === 'Enter' && handleAddPlayer()}
                                    placeholder="Nombre del jugador"
                                    className="flex-1"
                                />
                                <Button onClick={handleAddPlayer} className="bg-accent hover:bg-accent/90 text-accent-foreground"><Plus />Agregar</Button>
                            </div>
                            {players.length > 0 && (
                                <div className="mt-4 flex flex-wrap gap-2">
                                    {players.map(player => (
                                        <Badge key={player.id} variant="secondary" className="text-sm py-1 pl-3 pr-2">
                                            {player.name}
                                            <AlertDialog>
                                                <AlertDialogTrigger asChild>
                                                    <button className="ml-2 rounded-full hover:bg-destructive/20 text-destructive/80 hover:text-destructive">
                                                        <X className="w-4 h-4" />
                                                    </button>
                                                </AlertDialogTrigger>
                                                <AlertDialogContent>
                                                    <AlertDialogHeader>
                                                        <AlertDialogTitle>¿Eliminar a {player.name}?</AlertDialogTitle>
                                                        <AlertDialogDescription>Se perderán todos sus partidos y el calendario se regenerará.</AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter>
                                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                        <AlertDialogAction onClick={() => handleRemovePlayer(player.id)}>Eliminar</AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                        </Badge>
                                    ))}
                                </div>
                            )}
                        </div>

                        <Tabs value={activeTab} onValueChange={setActiveTab}>
                            <TabsList className="grid w-full grid-cols-2 md:w-auto md:inline-flex">
                                <TabsTrigger value="tabla" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Trophy />Tabla de Posiciones</TabsTrigger>
                                <TabsTrigger value="calendario" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Calendar />Calendario</TabsTrigger>
                            </TabsList>
                            <TabsContent value="tabla" className="mt-4">
                                <div className="overflow-x-auto rounded-lg border">
                                    <Table>
                                        <TableHeader>
                                            <TableRow className="bg-muted hover:bg-muted">
                                                <TableHead className="w-[50px] text-center">Pos</TableHead>
                                                <TableHead>Jugador</TableHead>
                                                <TableHead className="text-center">PJ</TableHead>
                                                <TableHead className="text-center text-green-600">G</TableHead>
                                                <TableHead className="text-center text-yellow-600">E</TableHead>
                                                <TableHead className="text-center text-red-600">P</TableHead>
                                                <TableHead className="text-center">GF</TableHead>
                                                <TableHead className="text-center">GC</TableHead>
                                                <TableHead className="text-center">DIF</TableHead>
                                                <TableHead className="text-center font-bold">PTS</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {standings.length > 0 ? standings.map((team, index) => (
                                                <TableRow key={team.id} className={index % 2 === 0 ? "bg-background" : "bg-muted/50"}>
                                                    <TableCell className="font-bold text-center text-lg">{index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : index + 1}</TableCell>
                                                    <TableCell className="font-semibold">{team.name}</TableCell>
                                                    <TableCell className="text-center">{team.played}</TableCell>
                                                    <TableCell className="text-center">{team.won}</TableCell>
                                                    <TableCell className="text-center">{team.drawn}</TableCell>
                                                    <TableCell className="text-center">{team.lost}</TableCell>
                                                    <TableCell className="text-center">{team.goalsFor}</TableCell>
                                                    <TableCell className="text-center">{team.goalsAgainst}</TableCell>
                                                    <TableCell className="text-center font-semibold">{team.goalDiff > 0 ? `+${team.goalDiff}` : team.goalDiff}</TableCell>
                                                    <TableCell className="text-center font-bold text-lg text-primary">{team.points}</TableCell>
                                                </TableRow>
                                            )) : (
                                                <TableRow><TableCell colSpan={10} className="text-center h-24">Añade al menos 2 jugadores para empezar.</TableCell></TableRow>
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>
                            </TabsContent>
                            <TabsContent value="calendario" className="mt-4">
                                <div className="space-y-8">
                                    {['Ida', 'Vuelta'].map(round => {
                                        const roundMatches = matches.filter(m => m.round === round);
                                        if (roundMatches.length === 0) return null;
                                        return (
                                            <div key={round}>
                                                <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><Calendar className="w-5 h-5" />Ronda de {round}</h3>
                                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                                    {roundMatches.map(match => (
                                                        <Card key={match.id} className="p-4">
                                                            {editingMatch === match.id ? (
                                                                <div className="flex items-center gap-2">
                                                                    <span className="flex-1 font-semibold text-right">{getPlayerName(match.homeId)}</span>
                                                                    <Input type="number" min="0" defaultValue={match.homeGoals ?? ''} id={`home-${match.id}`} className="w-16 text-center" />
                                                                    <span>-</span>
                                                                    <Input type="number" min="0" defaultValue={match.awayGoals ?? ''} id={`away-${match.id}`} className="w-16 text-center" />
                                                                    <span className="flex-1 font-semibold">{getPlayerName(match.awayId)}</span>
                                                                    <Button size="icon" variant="ghost" className="text-green-500 hover:text-green-600 hover:bg-green-100" onClick={() => handleUpdateMatch(match.id, (document.getElementById(`home-${match.id}`) as HTMLInputElement).value, (document.getElementById(`away-${match.id}`) as HTMLInputElement).value)}><Save className="w-4 h-4" /></Button>
                                                                    <Button size="icon" variant="ghost" className="text-gray-500 hover:text-gray-600 hover:bg-gray-100" onClick={() => setEditingMatch(null)}><X className="w-4 h-4" /></Button>
                                                                </div>
                                                            ) : (
                                                                <div className="flex items-center gap-4">
                                                                    <span className="flex-1 font-semibold text-right">{getPlayerName(match.homeId)}</span>
                                                                    <div className="flex items-center justify-center min-w-[80px]">
                                                                        {match.homeGoals !== null && match.awayGoals !== null ? (
                                                                            <span className="text-2xl font-bold">{match.homeGoals} - {match.awayGoals}</span>
                                                                        ) : (
                                                                            <span className="text-muted-foreground">vs</span>
                                                                        )}
                                                                    </div>
                                                                    <span className="flex-1 font-semibold">{getPlayerName(match.awayId)}</span>
                                                                    <Button size="icon" variant="outline" onClick={() => setEditingMatch(match.id)}><Edit2 className="w-4 h-4 text-primary" /></Button>
                                                                </div>
                                                            )}
                                                        </Card>
                                                    ))}
                                                </div>
                                            </div>
                                        );
                                    })}
                                     {matches.length === 0 && <div className="text-center h-24 text-muted-foreground flex items-center justify-center">El calendario se generará al añadir jugadores.</div>}
                                </div>
                            </TabsContent>
                        </Tabs>
                    </CardContent>
                    <CardFooter className="text-center text-muted-foreground text-sm flex-col items-center gap-1">
                        <p>Victoria: 3 pts | Empate: 1 pt | Derrota: 0 pts</p>
                        <p>Desempate: Diferencia de goles → Goles a favor</p>
                    </CardFooter>
                </Card>
            </div>
        </main>
    );
}
