
"use client";

import { PlusCircle, Upload, Trash2, Edit } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { useEffect, useState, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import Image from "next/image";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";


interface Layout {
    id: number;
    name: string;
    preview_url: string; 
    background_url?: string | null;
    content: any;
    watermark_url?: string | null;
}

interface StorageFile {
    name: string;
    url: string;
}

export default function AdminPage() {
  const [layouts, setLayouts] = useState<Layout[]>([]);
  const [frames, setFrames] = useState<StorageFile[]>([]);
  const [watermarks, setWatermarks] = useState<StorageFile[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingLayout, setEditingLayout] = useState<Layout | null>(null);
  const [isFrameUploadDialogOpen, setIsFrameUploadDialogOpen] = useState(false);
  const [isWatermarkUploadDialogOpen, setIsWatermarkUploadDialogOpen] = useState(false);

  const addFormRef = useRef<HTMLFormElement>(null);
  const editFormRef = useRef<HTMLFormElement>(null);
  const frameFormRef = useRef<HTMLFormElement>(null);
  const watermarkFormRef = useRef<HTMLFormElement>(null);
  const frameInputRef = useRef<HTMLInputElement>(null);
  const watermarkInputRef = useRef<HTMLInputElement>(null);

  const fetchLayouts = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("layouts").select("*").order('name');
    if (error) {
      console.error("Error fetching layouts:", error);
      toast({ title: "Error", description: "No se pudieron cargar las plantillas.", variant: 'destructive' });
    } else {
      setLayouts(data as Layout[]);
    }
    setLoading(false);
  };
  
  const fetchStorageAssets = async (folder: 'generic_frames' | 'generic_watermarks') => {
      const { data: fileList, error } = await supabase.storage.from('generic_assets').list(folder, {
          limit: 100,
      });

      if (error) {
          console.error(`Error fetching ${folder}:`, error);
          return [];
      }
      
      const { data: { publicUrl } } = supabase.storage.from('generic_assets').getPublicUrl('');
      
      // Filter out placeholder files like .gitkeep
      const validFiles = fileList.filter(file => !file.name.startsWith('.'));
      
      const assets = validFiles.map(file => ({
          name: file.name,
          url: `${publicUrl}/${folder}/${file.name}`
      }));
      
      return assets;
  };


  useEffect(() => {
    fetchLayouts();
    fetchStorageAssets('generic_frames').then(setFrames);
    fetchStorageAssets('generic_watermarks').then(setWatermarks);
  }, []);
  
  const handleAddLayout = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = formData.get('name') as string;
    const content = formData.get('content') as string;
    const frameValue = formData.get('frame_url') as string;

    const background_url = frameValue === 'none' ? undefined : frameValue;
    const preview_url = background_url || 'https://placehold.co/400x520.png';

    let parsedContent;
    try {
        parsedContent = JSON.parse(content);
    } catch(e) {
        toast({ title: "Error de Formato", description: "El contenido del JSON no es válido.", variant: 'destructive' });
        return;
    }

    const { error } = await supabase.from('layouts').insert({ name, content: parsedContent, preview_url, background_url });
    
    if (error) {
       toast({ title: "Error", description: "No se pudo agregar la plantilla. " + error.message, variant: 'destructive' });
    } else {
       toast({ title: "Éxito", description: "Plantilla agregada correctamente." });
       fetchLayouts();
       addFormRef.current?.reset();
       setIsAddDialogOpen(false);
    }
  };
  
  const handleEditLayoutClick = (layout: Layout) => {
    setEditingLayout(layout);
    setIsEditDialogOpen(true);
  };

  const handleUpdateLayout = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingLayout) return;

    const formData = new FormData(event.currentTarget);
    const name = formData.get('name') as string;
    const content = formData.get('content') as string;
    const frameValue = formData.get('frame_url') as string;
    
    const background_url = frameValue === 'none' ? null : frameValue;
    const preview_url = background_url || 'https://placehold.co/400x520.png';

    let parsedContent;
    try {
        parsedContent = JSON.parse(content);
    } catch(e) {
        toast({ title: "Error de Formato", description: "El contenido del JSON no es válido.", variant: 'destructive' });
        return;
    }

    const { error } = await supabase
        .from('layouts')
        .update({ name, content: parsedContent, preview_url, background_url })
        .eq('id', editingLayout.id);
        
    if (error) {
       toast({ title: "Error", description: "No se pudo actualizar la plantilla. " + error.message, variant: 'destructive' });
    } else {
       toast({ title: "Éxito", description: "Plantilla actualizada correctamente." });
       fetchLayouts();
       setIsEditDialogOpen(false);
       setEditingLayout(null);
    }
  };

  const handleDeleteLayout = async (layoutId: number) => {
    if (!window.confirm("¿Estás seguro de que quieres eliminar esta plantilla? Esta acción no se puede deshacer.")) {
        return;
    }
    const { error } = await supabase.from('layouts').delete().eq('id', layoutId);
    if (error) {
        toast({ title: "Error", description: "No se pudo eliminar la plantilla. " + error.message, variant: 'destructive' });
    } else {
        toast({ title: "Éxito", description: "Plantilla eliminada correctamente." });
        fetchLayouts();
    }
  };
  
  const handleFileUpload = async (event: React.FormEvent<HTMLFormElement>, folder: 'generic_frames' | 'generic_watermarks') => {
      event.preventDefault();
      const inputRef = folder === 'generic_frames' ? frameInputRef : watermarkInputRef;
      const file = inputRef.current?.files?.[0];

      if (!file) {
          toast({ title: "Error", description: "Por favor, selecciona un archivo.", variant: 'destructive' });
          return;
      }

      const fileName = file.name.replace(/[^a-zA-Z0-9.\\-_]/g, '_');
      const filePath = `${folder}/${Date.now()}_${fileName}`;

      try {
          const { error: uploadError } = await supabase.storage
              .from('generic_assets')
              .upload(filePath, file);

          if (uploadError) throw uploadError;

          toast({ title: "Éxito", description: `Archivo subido correctamente a ${folder}.` });
          if(folder === 'generic_frames') {
            setIsFrameUploadDialogOpen(false);
            fetchStorageAssets('generic_frames').then(setFrames);
          } else {
            setIsWatermarkUploadDialogOpen(false);
            fetchStorageAssets('generic_watermarks').then(setWatermarks);
          }

      } catch (error: any) {
          toast({ title: "Error al subir", description: error.message, variant: 'destructive' });
      }
  };


  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Panel de Administración de Plantillas</CardTitle>
              <CardDescription>
                Gestión de plantillas, marcos y marcas de agua.
              </CardDescription>
            </div>
            <div className="flex gap-2">
                <Dialog open={isFrameUploadDialogOpen} onOpenChange={setIsFrameUploadDialogOpen}>
                    <DialogTrigger asChild>
                        <Button size="sm" variant="outline" className="gap-1">
                            <Upload className="h-4 w-4" />
                            Subir Marco
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <form onSubmit={(e) => handleFileUpload(e, 'generic_frames')} ref={frameFormRef}>
                            <DialogHeader>
                                <DialogTitle>Subir Nuevo Marco</DialogTitle>
                                <DialogDescription>
                                    El archivo se guardará en la carpeta `generic_frames`.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="frame-file" className="text-right">Archivo</Label>
                                    <Input id="frame-file" name="frame-file" type="file" accept="image/png, image/jpeg, image/svg+xml" className="col-span-3" ref={frameInputRef} required/>
                                </div>
                            </div>
                            <DialogFooter>
                                <DialogClose asChild><Button type="button" variant="outline">Cancelar</Button></DialogClose>
                                <Button type="submit">Subir</Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                 <Dialog open={isWatermarkUploadDialogOpen} onOpenChange={setIsWatermarkUploadDialogOpen}>
                    <DialogTrigger asChild>
                        <Button size="sm" variant="outline" className="gap-1">
                            <Upload className="h-4 w-4" />
                            Subir Marca de Agua
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <form onSubmit={(e) => handleFileUpload(e, 'generic_watermarks')} ref={watermarkFormRef}>
                            <DialogHeader>
                                <DialogTitle>Subir Nueva Marca de Agua</DialogTitle>
                                <DialogDescription>
                                     El archivo se guardará en la carpeta `generic_watermarks`.
                                </DialogDescription>
                            </DialogHeader>
                             <div className="grid gap-4 py-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="watermark-file" className="text-right">Archivo</Label>
                                    <Input id="watermark-file" name="watermark-file" type="file" accept="image/png, image/jpeg, image/svg+xml" className="col-span-3" ref={watermarkInputRef} required/>
                                </div>
                            </div>
                            <DialogFooter>
                                <DialogClose asChild><Button type="button" variant="outline">Cancelar</Button></DialogClose>
                                <Button type="submit">Subir</Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                    <DialogTrigger asChild>
                        <Button size="sm" className="gap-1">
                            <PlusCircle className="h-4 w-4" />
                            Agregar Plantilla
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[625px]">
                        <form onSubmit={handleAddLayout} ref={addFormRef}>
                            <DialogHeader>
                                <DialogTitle>Agregar Nueva Plantilla de Receta</DialogTitle>
                                <DialogDescription>
                                Define una nueva plantilla usando un formato JSON.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="name" className="text-right">Nombre</Label>
                                    <Input id="name" name="name" placeholder="Ej. Plantilla Pediátrica" className="col-span-3" required/>
                                </div>
                                
                                 <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="frame_url" className="text-right">Marco</Label>
                                    <Select name="frame_url" defaultValue="none">
                                        <SelectTrigger className="col-span-3" id="frame_url">
                                            <SelectValue placeholder="Seleccionar un marco..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">Sin marco</SelectItem>
                                            {frames.map(f => (
                                                <SelectItem key={f.url} value={f.url}>
                                                    {f.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="grid grid-cols-4 items-start gap-4">
                                <Label htmlFor="content" className="text-right pt-2">Contenido JSON</Label>
                                <Textarea id="content" name="content" placeholder={`{
  "width": 816,
  "height": 1056,
  "version": 1,
  "backgroundColor": "#FFFFFF",
  "fontFamily": "Manrope, sans-serif",
  "itemsPerPage": 5,
  "mainContentPaddingBottom": "150px",
  "elements": [
    {
      "id": "logo",
      "type": "image",
      "data": "{{settings.logo_url}}",
      "style": {
        "position": "absolute",
        "top": "50px",
        "left": "60px",
        "width": "150px",
        "height": "60px"
      }
    },
    {
      "id": "clinic_name_top_right",
      "type": "text",
      "data": "<strong>{{settings.clinic_name}}</strong>",
      "style": {
        "position": "absolute",
        "top": "55px",
        "right": "60px",
        "fontSize": "16px",
        "textAlign": "right"
      }
    },
    {
      "id": "clinic_address_top_right",
      "type": "text",
      "data": "{{settings.address}}",
      "style": {
        "position": "absolute",
        "top": "78px",
        "right": "60px",
        "fontSize": "14px",
        "color": "#555",
        "textAlign": "right"
      }
    },
    {
      "id": "doctor_name_main",
      "type": "text",
      "data": "<strong>{{settings.doctor_title}} {{settings.doctor_name}}</strong>",
      "style": {
        "position": "absolute",
        "top": "55px",
        "left": "50%",
        "transform": "translateX(-50%)",
        "fontSize": "22px",
        "textAlign": "center"
      }
    },
    {
      "id": "doctor_specialty",
      "type": "text",
      "data": "{{settings.specialty}}",
      "style": {
        "position": "absolute",
        "top": "85px",
        "left": "50%",
        "transform": "translateX(-50%)",
        "fontSize": "14px",
        "color": "#555",
        "textAlign": "center"
      }
    },
    {
      "id": "doctor_professional_id",
      "type": "text",
      "data": "Céd. Prof. {{settings.professional_id}}",
      "style": {
        "position": "absolute",
        "top": "105px",
        "left": "50%",
        "transform": "translateX(-50%)",
        "fontSize": "14px",
        "color": "#555",
        "textAlign": "center"
      }
    },
    {
      "id": "patient_info_container",
      "type": "text",
      "data": "<div><strong>Paciente:</strong> {{prescription.patient_details.name}}</div><div><strong>Edad:</strong> {{prescription.patient_details.age}} años&nbsp;&nbsp;&nbsp;<strong>Peso:</strong> {{prescription.patient_details.weight}} kg&nbsp;&nbsp;&nbsp;<strong>Sexo:</strong> {{prescription.patient_details.sex}}</div><div style=\\\\'text-align: right;\\\\'><strong>Folio:</strong> RX-{{prescription.id}}</div><div style=\\\\'text-align: right;\\\\'><strong>Fecha:</strong> {{formatDate prescription.created_at \\'dd/MM/yy\\'}}</div>",
      "style": {
        "position": "absolute",
        "top": "150px",
        "left": "60px",
        "right": "60px",
        "display": "grid",
        "gridTemplateColumns": "3fr 1fr",
        "gap": "5px 20px",
        "fontSize": "14px",
        "alignItems": "flex-start",
        "lineHeight": "1.5"
      }
    },
    {
      "id": "rx_title",
      "type": "text",
      "data": "<strong>Rx.</strong>",
      "style": {
        "position": "absolute",
        "top": "240px",
        "left": "60px",
        "fontSize": "16px"
      }
    },
    {
      "id": "medications_list",
      "type": "medications",
      "style": {
        "position": "absolute",
        "top": "270px",
        "left": "60px",
        "right": "60px",
        "display": "flex",
        "flexDirection": "column",
        "gap": "15px"
      },
      "itemTemplate": {
        "containerStyle": {
          "paddingBottom": "10px",
          "borderBottom": "1px solid #EEE"
        },
        "elements": [
          {
            "data": "<strong>{{index}}. {{med.name}}</strong> {{#if med.commercialName}}({{med.commercialName}}){{/if}} - <strong>{{med.dosage}}</strong>",
            "style": {
              "fontSize": "14px",
              "marginBottom": "8px"
            }
          },
          {
            "data": "<div style=\\\\'display: grid; grid-template-columns: 1fr 1fr 1fr; font-size: 13px; color: #555; padding-left: 20px;\\\\'><span>Vía: {{med.route}}</span><span>Frecuencia: {{med.frequency}}</span><span>Duración: {{med.duration}}</span></div>",
            "style": {}
          },
          {
            "data": "{{#if med.indications}}<div style=\\\\'font-size: 13px; color: #555; padding-left: 20px; padding-top: 5px;\\\\'>Indicaciones: {{med.indications}}</div>{{/if}}",
            "style": {}
          }
        ]
      }
    }
  ],
  "footerElements": [
    {
      "id": "signature_image",
      "type": "image",
      "data": "{{settings.signature_url}}",
      "style": {
        "position": "absolute",
        "left": "50%",
        "transform": "translateX(-50%)",
        "bottom": "115px",
        "width": "200px",
        "height": "80px"
      }
    },
    {
      "id": "signature_line",
      "type": "divider",
      "style": {
        "position": "absolute",
        "left": "calc(50% - 125px)",
        "bottom": "110px",
        "width": "250px",
        "height": "1px",
        "backgroundColor": "#383838"
      }
    },
    {
      "id": "signature_name",
      "type": "text",
      "data": "{{settings.doctor_title}} {{settings.doctor_name}}",
      "style": {
        "position": "absolute",
        "left": "50%",
        "transform": "translateX(-50%)",
        "bottom": "90px",
        "fontSize": "14px",
        "textAlign": "center"
      }
    },
    {
      "id": "footer_contact_info",
      "type": "text",
      "data": "<div style=\\\\'display: flex; justify-content: center; align-items: center; gap: 20px;\\\\'><span style=\\\\'display: flex; align-items: center; gap: 5px;\\\\'><svg xmlns=\\\\'http://www.w3.org/2000/svg\\\\' width=\\\\'14\\\\' height=\\\\'14\\\\' viewBox=\\\\'0 0 24 24\\\\' fill=\\\\'none\\\\' stroke=\\\\'currentColor\\\\' stroke-width=\\\\'2\\\\' stroke-linecap=\\\\'round\\\\' stroke-linejoin=\\\\'round\\\\'><path d=\\\\'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z\\\\'></path></svg> {{settings.phone}}</span><span style=\\\\'display: flex; align-items: center; gap: 5px;\\\\'><svg xmlns=\\\\'http://www.w3.org/2000/svg\\\\' width=\\\\'14\\\\' height=\\\\'14\\\\' viewBox=\\\\'0 0 24 24\\\\' fill=\\\\'none\\\\' stroke=\\\\'currentColor\\\\' stroke-width=\\\\'2\\\\' stroke-linecap=\\\\'round\\\\' stroke-linejoin=\\\\'round\\\\'><rect width=\\\\'20\\\\' height=\\\\'16\\\\' x=\\\\'2\\\\' y=\\\\'4\\\\' rx=\\\\'2\\\\'></rect><path d=\\\\'m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7\\\\'></path></svg> {{settings.email}}</span></div>",
      "style": {
        "position": "absolute",
        "bottom": "45px",
        "left": "60px",
        "right": "60px",
        "textAlign": "center",
        "fontSize": "13px"
      }
    }
  ]
}`} className="col-span-3 font-mono" rows={15} required/>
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
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Previsualización</TableHead>
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center">Cargando...</TableCell>
                </TableRow>
              ) : layouts.length === 0 ? (
                  <TableRow>
                      <TableCell colSpan={3} className="text-center">No se encontraron plantillas.</TableCell>
                  </TableRow>
              ) : (
                  layouts.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="font-medium">{l.name}</TableCell>
                       <TableCell>
                         <Image src={l.preview_url || 'https://placehold.co/100x130.png'} alt={l.name} width={50} height={65} className="rounded-sm border" />
                       </TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button variant="outline" size="sm" onClick={() => handleEditLayoutClick(l)}>
                            <Edit className="h-4 w-4 mr-2"/>
                            Editar
                        </Button>
                        <Button variant="destructive" size="sm" onClick={() => handleDeleteLayout(l.id)}>
                          <Trash2 className="h-4 w-4 mr-2"/>
                          Eliminar
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      
      {editingLayout && (
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="sm:max-w-[625px]">
            <form onSubmit={handleUpdateLayout} ref={editFormRef}>
              <DialogHeader>
                <DialogTitle>Editar Plantilla</DialogTitle>
                <DialogDescription>
                  Actualiza la información de la plantilla.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="name-edit" className="text-right">Nombre</Label>
                      <Input id="name-edit" name="name" defaultValue={editingLayout.name} className="col-span-3" required/>
                  </div>
                  
                  <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="frame_url-edit" className="text-right">Marco</Label>
                      <Select name="frame_url" defaultValue={editingLayout.background_url || 'none'}>
                          <SelectTrigger className="col-span-3" id="frame_url-edit">
                              <SelectValue placeholder="Seleccionar un marco..." />
                          </SelectTrigger>
                          <SelectContent>
                              <SelectItem value="none">Sin marco</SelectItem>
                              {frames.map(f => (
                                  <SelectItem key={f.url} value={f.url}>
                                      {f.name}
                                  </SelectItem>
                              ))}
                          </SelectContent>
                      </Select>
                  </div>

                  <div className="grid grid-cols-4 items-start gap-4">
                  <Label htmlFor="content-edit" className="text-right pt-2">Contenido JSON</Label>
                  <Textarea id="content-edit" name="content" defaultValue={JSON.stringify(editingLayout.content, null, 2)} className="col-span-3 font-mono" rows={15} required/>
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
