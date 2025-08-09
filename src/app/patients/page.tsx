
"use client";

import { PlusCircle, Edit, History } from "lucide-react";
import Link from 'next/link';
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEffect, useState, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";

interface Patient {
  id: number;
  name: string;
  age: number;
  weight: number;
  sex: string;
}

export default function PatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  
  const addFormRef = useRef<HTMLFormElement>(null);
  const editFormRef = useRef<HTMLFormElement>(null);


  const fetchPatients = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("patients").select("*").order('name');
    if (error) {
      console.error("Error fetching patients:", error);
      toast({ title: "Error", description: "No se pudieron cargar los pacientes.", variant: 'destructive' });
    } else {
      setPatients(data as Patient[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPatients();
  }, []);
  
  const handleAddPatient = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = formData.get('name') as string;
    const age = Number(formData.get('age'));
    const weight = Number(formData.get('weight'));
    const sex = 'Masculino'; // Hardcoded for now, add a select later

    const { error } = await supabase.from('patients').insert({ name, age, weight, sex });
    if (error) {
       toast({ title: "Error", description: "No se pudo agregar el paciente. " + error.message, variant: 'destructive' });
    } else {
       toast({ title: "Éxito", description: "Paciente agregado correctamente." });
       fetchPatients();
       addFormRef.current?.reset();
       setIsAddDialogOpen(false);
    }
  };

  const handleEditPatient = (patient: Patient) => {
    setEditingPatient(patient);
    setIsEditDialogOpen(true);
  };

  const handleUpdatePatient = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingPatient) return;
    
    const formData = new FormData(event.currentTarget);
    const name = formData.get('name') as string;
    const age = Number(formData.get('age'));
    const weight = Number(formData.get('weight'));
    const sex = 'Masculino'; // Hardcoded for now

    const { error } = await supabase
        .from('patients')
        .update({ name, age, weight, sex })
        .eq('id', editingPatient.id);

    if (error) {
        toast({ title: "Error", description: "No se pudo actualizar el paciente. " + error.message, variant: 'destructive' });
    } else {
        toast({ title: "Éxito", description: "Paciente actualizado correctamente." });
        fetchPatients();
        setIsEditDialogOpen(false);
        setEditingPatient(null);
    }
  };


  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Librería de Pacientes</CardTitle>
              <CardDescription>
                Gestione la información de sus pacientes.
              </CardDescription>
            </div>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1">
                  <PlusCircle className="h-4 w-4" />
                  Agregar Paciente
                </Button>
              </DialogTrigger>
              <DialogContent>
                <form onSubmit={handleAddPatient} ref={addFormRef}>
                  <DialogHeader>
                    <DialogTitle>Agregar Nuevo Paciente</DialogTitle>
                    <DialogDescription>
                      Complete el formulario para agregar un nuevo paciente a su librería.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="name-add" className="text-right">Nombre</Label>
                      <Input id="name-add" name="name" placeholder="Juan Pérez" className="col-span-3" required/>
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="age-add" className="text-right">Edad</Label>
                      <Input id="age-add" name="age" type="number" placeholder="35" className="col-span-3" required/>
                    </div>
                     <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="weight-add" className="text-right">Peso (kg)</Label>
                      <Input id="weight-add" name="weight" type="number" placeholder="75" className="col-span-3" required/>
                    </div>
                  </div>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button type="button" variant="outline">Cancelar</Button>
                    </DialogClose>
                    <Button type="submit">Guardar</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre Completo</TableHead>
                <TableHead>Edad</TableHead>
                <TableHead>Peso</TableHead>
                <TableHead>Sexo</TableHead>
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center">Cargando...</TableCell>
                </TableRow>
              ) : patients.length === 0 ? (
                   <TableRow>
                      <TableCell colSpan={5} className="text-center">No se encontraron pacientes.</TableCell>
                  </TableRow>
              ) : (
                patients.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell>{p.age}</TableCell>
                    <TableCell>{p.weight} kg</TableCell>
                    <TableCell>{p.sex}</TableCell>
                    <TableCell className="text-right space-x-2">
                       <Button asChild variant="outline" size="sm">
                          <Link href={`/history?patientName=${encodeURIComponent(p.name)}`} title="Ver historial del paciente">
                            <History className="h-4 w-4 mr-2"/>
                            Ver Historial
                          </Link>
                       </Button>
                      <Button variant="outline" size="sm" onClick={() => handleEditPatient(p)}>
                        <Edit className="h-4 w-4 mr-2"/>
                        Editar
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      
      {editingPatient && (
          <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
               <DialogContent>
                <form onSubmit={handleUpdatePatient} ref={editFormRef}>
                  <DialogHeader>
                    <DialogTitle>Editar Paciente</DialogTitle>
                    <DialogDescription>
                      Actualice la información del paciente.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="name-edit" className="text-right">Nombre</Label>
                      <Input id="name-edit" name="name" defaultValue={editingPatient.name} className="col-span-3" required/>
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="age-edit" className="text-right">Edad</Label>
                      <Input id="age-edit" name="age" type="number" defaultValue={editingPatient.age} className="col-span-3" required/>
                    </div>
                     <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="weight-edit" className="text-right">Peso (kg)</Label>
                      <Input id="weight-edit" name="weight" type="number" defaultValue={editingPatient.weight} className="col-span-3" required/>
                    </div>
                  </div>
                  <DialogFooter>
                     <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>Cancelar</Button>
                     <Button type="submit">Guardar Cambios</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
          </Dialog>
      )}

    </>
  );
}


