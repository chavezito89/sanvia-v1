
"use client";

import * as React from "react";
import { ListFilter, Search, ArrowLeft } from "lucide-react";
import { format } from 'date-fns';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';


import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";

interface Prescription {
  id: number;
  created_at: string;
  patient_details: { name: string };
  prescription_items: { medication_details: any }[];
}

function HistoryPageContent() {
  const [prescriptions, setPrescriptions] = React.useState<Prescription[]>([]);
  const [filteredPrescriptions, setFilteredPrescriptions] = React.useState<Prescription[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [sortOption, setSortOption] = React.useState("newest");
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();

  React.useEffect(() => {
    const patientName = searchParams.get('patientName');
    if (patientName) {
      setSearchTerm(patientName);
    }
  }, [searchParams]);

  React.useEffect(() => {
    const fetchHistory = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("prescriptions")
        .select(`
          id,
          created_at,
          patient_details,
          prescription_items (
            medication_details
          )
        `);

      if (error) {
        console.error("Error fetching history:", error);
        toast({ title: "Error", description: "No se pudo cargar el historial.", variant: 'destructive' });
        setPrescriptions([]);
      } else {
        setPrescriptions(data as any || []);
      }
      setLoading(false);
    };
    fetchHistory();
  }, [toast]);

  React.useEffect(() => {
    let processedData = [...prescriptions];

    // 1. Filter by search term
    if (searchTerm) {
      processedData = processedData.filter(p => 
        p.patient_details.name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // 2. Sort based on sort option
    switch (sortOption) {
      case 'newest':
        processedData.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        break;
      case 'oldest':
        processedData.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        break;
      case 'patient':
        processedData.sort((a, b) => a.patient_details.name.localeCompare(b.patient_details.name));
        break;
    }

    setFilteredPrescriptions(processedData);

  }, [searchTerm, sortOption, prescriptions]);


  return (
    <Card>
      <CardHeader>
        <CardTitle>Historial de Recetas</CardTitle>
        <CardDescription>
          Busque y gestione las recetas emitidas anteriormente.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between gap-4 mb-4">
           <div className="flex items-center gap-2 flex-1">
             <Button
              variant="outline"
              size="icon"
              className="h-9 w-9"
              onClick={() => router.back()}
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="sr-only">Regresar</span>
            </Button>
            <div className="relative flex-1">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                type="search"
                placeholder="Buscar por paciente..."
                className="pl-8 sm:w-full md:w-[200px] lg:w-[300px]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-9 gap-1">
                <ListFilter className="h-3.5 w-3.5" />
                <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                  Filtrar
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Ordenar por</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuRadioGroup value={sortOption} onValueChange={setSortOption}>
                <DropdownMenuRadioItem value="newest">Más Recientes</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="oldest">Más Antiguas</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="patient">Paciente (A-Z)</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Folio</TableHead>
              <TableHead>Paciente</TableHead>
              <TableHead className="hidden md:table-cell">
                Medicamentos
              </TableHead>
              <TableHead>Fecha de Emisión</TableHead>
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
            ) : filteredPrescriptions.length === 0 ? (
                 <TableRow>
                    <TableCell colSpan={5} className="text-center">
                        {searchTerm ? "No se encontraron resultados para su búsqueda." : "No se encontraron recetas."}
                    </TableCell>
                </TableRow>
            ) : (
                filteredPrescriptions.map((p) => (
                <TableRow key={p.id}>
                    <TableCell className="font-medium">RX-{p.id}</TableCell>
                    <TableCell>{p.patient_details.name}</TableCell>
                    <TableCell className="hidden md:table-cell">
                    <Badge variant="outline">{p.prescription_items.length}</Badge>
                    </TableCell>
                    <TableCell>{format(new Date(p.created_at), 'dd/MM/yyyy')}</TableCell>
                    <TableCell className="text-right">
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/print/${p.id}`}>Ver / Imprimir</Link>
                    </Button>
                    </TableCell>
                </TableRow>
                ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}


export default function HistoryPage() {
    return (
        <React.Suspense fallback={<div>Cargando...</div>}>
            <HistoryPageContent />
        </React.Suspense>
    )
}
