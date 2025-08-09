

'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import jsPDF from 'jspdf';
import { toPng } from 'html-to-image';
import Handlebars from 'handlebars';

import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Printer } from 'lucide-react';
import { useColorizeImage } from '@/hooks/use-colorize-image';
import { BASE_FRAME_COLOR } from '@/lib/constants';

// =================================================================
// TYPE DEFINITIONS
// =================================================================

export interface SettingsData {
  id: number;
  doctor_name?: string;
  professional_id?: string;
  specialty?: string;
  doctor_gender?: 'male' | 'female' | 'other';
  clinic_name?: string;
  address?: string;
  phone?: string;
  email?: string;
  logo_url?: string;
  signature_url?: string;
  layout_id?: number;
  frame_color?: string;
  frame_opacity?: number;
  watermark_opacity?: number;
}


export interface PrescriptionItem {
    medication_details: {
      name: string;
      commercialName?: string;
      dosage: string;
      route: string;
      frequency: string;
      duration: string;
      indications?: string;
    };
}
export interface Prescription {
  id: number;
  created_at: string;
  patient_details: {
    name: string;
    age: number;
    weight: number;
    sex: string;
  };
  prescription_items: PrescriptionItem[];
}

export interface Layout {
    id: number;
    name: string;
    content: any; // The JSON content of the layout
    background_url?: string;
    watermark_url?: string | null;
}

export interface FullPrescriptionData {
  prescription: Prescription;
  settings: SettingsData;
  layout: Layout;
}

// =================================================================
// DYNAMIC LAYOUT RENDERER
// =================================================================

// Register Handlebars helpers
Handlebars.registerHelper('formatDate', (date, formatString) => {
    try {
        return format(new Date(date), formatString, { locale: es });
    } catch (e) {
        return date;
    }
});
Handlebars.registerHelper('if', function(this: any, conditional: any, options: any) {
    if (conditional) {
        return options.fn(this);
    } else {
        return options.inverse(this);
    }
});


const getDoctorTitle = (settings: SettingsData) => {
    switch (settings.doctor_gender) {
        case 'male': return 'Dr. ';
        case 'female': return 'Dra. ';
        default: return '';
    }
};

export const DynamicLayoutRenderer = React.forwardRef<HTMLDivElement, { 
    data: FullPrescriptionData, 
    items: PrescriptionItem[],
    pageNumber: number,
    totalPages: number,
}>(( { data, items, pageNumber, totalPages }, ref) => {

    const { prescription, settings, layout } = data;
    const colorFilter = useColorizeImage(settings.frame_color || BASE_FRAME_COLOR, BASE_FRAME_COLOR);
    const accentColor = settings.frame_color || BASE_FRAME_COLOR;
    const layoutContent = layout.content || {};

    
    const renderContext = {
        prescription,
        settings: { ...settings, doctor_title: getDoctorTitle(settings) },
        items,
        pageNumber,
        totalPages
    };
    
    const getTemplate = React.useCallback((templateString: string) => {
        if (typeof templateString !== 'string') return () => templateString;
        return Handlebars.compile(templateString, { noEscape: true });
    }, []);

    const processAndStyleHtml = (html: string, elementId?: string) => {
        if (typeof document === 'undefined') return html; 
        
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = html;

        const applyColor = (el: HTMLElement) => {
            el.style.color = accentColor;
             // Apply color to nested SVGs
            const svgs = el.getElementsByTagName('svg');
            for (let j = 0; j < svgs.length; j++) {
                svgs[j].style.fill = accentColor;
            }
        };

        const strongTags = tempDiv.getElementsByTagName('strong');
        for (let i = 0; i < strongTags.length; i++) {
           applyColor(strongTags[i]);
        }
        
        // Specific elements to colorize fully
        const elementsToColorize = ['signature_name', 'footer_contact_info'];
        if (elementId && elementsToColorize.includes(elementId)) {
            applyColor(tempDiv);
        }

        return tempDiv.innerHTML;
    };


    const renderElement = (element: any, index: number) => {
        const key = `${element.id}-${index}`;
        const style: React.CSSProperties = { ...element.style };
        
        let content: React.ReactNode = null;

        if (element.data) {
            try {
                const rawHtml = getTemplate(element.data)(renderContext);
                const styledHtml = processAndStyleHtml(rawHtml, element.id);
                content = styledHtml;
            } catch (e) {
                console.error("Error rendering template:", e);
                content = `Error: ${element.data}`;
            }
        } else {
            content = element.content || '';
        }
        
        // Conditional display based on handlebars template in style
        if (style.display && typeof style.display === 'string' && style.display.includes('{{')) {
            try {
                style.display = getTemplate(style.display)(renderContext) as any;
            } catch (e) {
                style.display = 'block';
            }
        }
        
        switch (element.type) {
            case 'text':
                return <div key={key} style={style} dangerouslySetInnerHTML={{ __html: content as string }}></div>;
            
            case 'image':
                const src = content as string;
                if (!src) return null;
                const imageStyle: React.CSSProperties = {};
                if (element.applyColorFilter) {
                    imageStyle.filter = colorFilter;
                }
                return (
                    <div key={key} style={style}>
                        <Image src={src} alt={element.id || 'image'} layout="fill" objectFit="contain" unoptimized style={imageStyle} />
                    </div>
                );
            
            case 'divider':
                return <div key={key} style={style}></div>;

            case 'medications':
                 const itemsPerPage = layoutContent?.itemsPerPage || 6;
                return (
                    <div key={key} style={style}>
                        {items.map((item, medIndex) => {
                             const globalIndex = (pageNumber - 1) * itemsPerPage + medIndex + 1;
                            const itemContext = {
                                med: item.medication_details,
                                index: globalIndex,
                                ...renderContext
                            };
                            return (
                                <div key={medIndex} style={element.itemTemplate.containerStyle}>
                                    {element.itemTemplate.elements.map((el: any, elIndex: number) => {
                                        try {
                                           const elStyle = { ...el.style };
                                            if (elStyle.display && typeof elStyle.display === 'string' && elStyle.display.includes('{{')) {
                                               elStyle.display = getTemplate(elStyle.display)(itemContext);
                                            }
                                            const rawItemHtml = getTemplate(el.data)(itemContext);
                                            const styledItemHtml = processAndStyleHtml(rawItemHtml);
                                            return (
                                                <div key={elIndex} style={elStyle} dangerouslySetInnerHTML={{ __html: styledItemHtml }}>
                                                </div>
                                            );
                                        } catch (e) {
                                            return <div key={elIndex} style={{color: 'red'}}>Template Error</div>
                                        }
                                    })}
                                </div>
                            );
                        })}
                    </div>
                );

            default:
                return null;
        }
    };
    
    const pageStyle: React.CSSProperties = {
        position: 'relative',
        fontFamily: layoutContent.fontFamily || 'sans-serif',
        backgroundColor: layoutContent.backgroundColor || 'white',
        width: `${layoutContent.width}px` || '816px',
        height: `${layoutContent.height}px` || '1056px',
        overflow: 'hidden',
        color: 'black',
        margin: '0 auto',
    };

    const backgroundStyle: React.CSSProperties = {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        zIndex: 0,
    };
    
    if (layout.background_url) {
        backgroundStyle.backgroundImage = `url(${layout.background_url})`;
        backgroundStyle.filter = colorFilter;
        backgroundStyle.opacity = settings.frame_opacity ?? 1;
    }

    const watermarkStyle: React.CSSProperties = {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundImage: `url(${layout.watermark_url})`,
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'center',
        backgroundSize: '50%',
        opacity: settings.watermark_opacity ?? 0.1,
        zIndex: 0,
        filter: colorFilter,
    }


    const mainContentStyle: React.CSSProperties = {
        position: 'relative',
        height: '100%',
        paddingBottom: layoutContent.mainContentPaddingBottom || '0px',
        zIndex: 1,
    }

    return (
        <div ref={ref} style={pageStyle}>
            <div style={backgroundStyle}></div>
           {layout.watermark_url && <div style={watermarkStyle}></div>}
            
            <div style={mainContentStyle}>
                 {(layoutContent.elements || []).map(renderElement)}
            </div>
            
            <div style={{ position: 'relative', zIndex: 100 }}>
                {(layoutContent.footerElements || []).map(renderElement)}
            </div>

        </div>
    );
});
DynamicLayoutRenderer.displayName = "DynamicLayoutRenderer";


// =================================================================
// MAIN COMPONENT
// =================================================================
export default function PrintPage() {
  const params = useParams();
  const id = params.id as string;
  const [data, setData] = React.useState<FullPrescriptionData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  
  const [paginatedItems, setPaginatedItems] = React.useState<PrescriptionItem[][]>([]);
  const pageRefs = React.useRef<(HTMLDivElement | null)[]>([]);


  React.useEffect(() => {
    if (!id) return;

    const fetchPrescriptionData = async () => {
      try {
        setLoading(true);

        const { data: prescriptionData, error: prescriptionError } = await supabase
          .from('prescriptions')
          .select('*, prescription_items(medication_details)')
          .eq('id', id)
          .single();

        if (prescriptionError) throw new Error(`Error al buscar la receta: ${prescriptionError.message}`);
        
        const { data: settingsData, error: settingsError } = await supabase
            .from("settings")
            .select("id, layout_id, frame_color, signature_url, logo_url, frame_opacity, watermark_opacity")
            .eq("id", 1)
            .maybeSingle();
        if (settingsError) throw new Error(`Error en settings: ${settingsError.message}`);

        const { data: doctorData, error: doctorError } = await supabase
            .from("doctor_info")
            .select("doctor_name, professional_id, specialty, doctor_gender")
            .eq("id", 1)
            .maybeSingle();
        if (doctorError) throw new Error(`Error en doctor_info: ${doctorError.message}`);
        
        const { data: clinicData, error: clinicError } = await supabase
            .from("clinic_info")
            .select("clinic_name, address, phone, email")
            .eq("id", 1)
            .maybeSingle();
        if (clinicError) throw new Error(`Error en clinic_info: ${clinicError.message}`);

        const combinedSettings: SettingsData = {
            id: settingsData?.id || 1,
            ...(settingsData || {}),
            ...(doctorData || {}),
            ...(clinicData || {}),
        };

        const layoutId = combinedSettings.layout_id || 1; 
        const { data: layoutData, error: layoutError } = await supabase
            .from('layouts')
            .select('*')
            .eq('id', layoutId)
            .single();
        
        if (layoutError) throw new Error(`Error al buscar el layout: ${layoutError.message}`);
        
        const fullData = {
          prescription: prescriptionData as Prescription,
          settings: combinedSettings,
          layout: layoutData as Layout
        };

        setData(fullData);
        
        const allItems = fullData.prescription.prescription_items;
        const pages: PrescriptionItem[][] = [];
        const itemsPerPage = layoutData?.content?.itemsPerPage || 6;
        for (let i = 0; i < allItems.length; i += itemsPerPage) {
            pages.push(allItems.slice(i, i + itemsPerPage));
        }
        if(pages.length === 0) pages.push([]); // Ensure at least one page for prescriptions with no meds
        setPaginatedItems(pages);

      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchPrescriptionData();
  }, [id]);

  const generatePdf = async () => {
      if (!data || paginatedItems.length === 0) return;
      setLoading(true);

      const { prescription, layout } = data;
      const pdfWidth = layout.content.width * (72 / 96); // Convert px to points (assuming 96 DPI)
      const pdfHeight = layout.content.height * (72 / 96);


      const doc = new jsPDF({
        orientation: pdfWidth > pdfHeight ? 'landscape' : 'portrait',
        unit: 'pt',
        format: [pdfWidth, pdfHeight]
      });

      try {
        for (let i = 0; i < paginatedItems.length; i++) {
          const pageElement = pageRefs.current[i];
          if (pageElement) {
            if (i > 0) {
              doc.addPage([pdfWidth, pdfHeight], pdfWidth > pdfHeight ? 'landscape' : 'portrait');
            }
            const dataUrl = await toPng(pageElement, {
                canvasWidth: layout.content.width,
                canvasHeight: layout.content.height,
                pixelRatio: 2,
                style: {
                    fontFamily: layout.content.fontFamily,
                },
                fetchRequestInit: {
                    headers: new Headers({ 'Access-Control-Allow-Origin': '*' }),
                    credentials: 'omit'
                },
                delay: 500, 
            });
            doc.addImage(dataUrl, 'PNG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
          }
        }
        
        doc.save(`receta-${prescription.patient_details.name.replace(/\s/g, '_')}-${prescription.id}.pdf`);

      } catch (err: any) {
         console.error('oops, something went wrong!', err);
         setError('No se pudo generar el PDF. ' + err.message);
      } finally {
        setLoading(false);
      }
  };


  if (loading && !data) {
    return <div className="flex h-screen items-center justify-center">Cargando receta...</div>;
  }

  if (error) {
    return <div className="flex h-screen items-center justify-center text-red-500">Error: {error}</div>;
  }

  if (!data) {
    return <div className="flex h-screen items-center justify-center">No se encontró la receta.</div>;
  }

  return (
    <div className="bg-gray-100 min-h-screen p-4 sm:p-8">
       <div className="max-w-4xl mx-auto mb-4 flex justify-end items-center gap-4 print:hidden">
          <Button onClick={generatePdf} disabled={loading}>
            {loading ? 'Generando...' : <><Printer className="mr-2 h-4 w-4" />Descargar PDF</>}
          </Button>
        </div>

        <div id="pdf-container" className="max-w-4xl mx-auto shadow-lg space-y-4 flex flex-col">
          {paginatedItems.map((items, index) => (
             <DynamicLayoutRenderer 
                key={index}
                ref={el => {
                  if(el) pageRefs.current[index] = el;
                }}
                data={data}
                items={items}
                pageNumber={index + 1}
                totalPages={paginatedItems.length}
             />
          ))}
        </div>
    </div>
  );
}
