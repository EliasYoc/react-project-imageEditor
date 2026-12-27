import { ChevronDown } from "lucide-react";
import { Accordion as RadixAccordion } from "radix-ui";
import type { ReactNode } from "react";
import styles from "./Accordion.module.css";

/**
 * Lista de secciones que se abren y se cierran al pulsar su título. Empiezan
 * cerradas, y abrir una cierra la anterior.
 */
export const Accordion = ({ children }: { children: ReactNode }) => (
  <RadixAccordion.Root type="single" collapsible>
    {children}
  </RadixAccordion.Root>
);

export interface AccordionItemProps {
  /** Siempre a la vista; no se repite en el mismo `Accordion`. */
  title: string;
  children: ReactNode;
}

/** Una sección de un `Accordion`. Su título es un `h3`. */
export const AccordionItem = ({ title, children }: AccordionItemProps) => (
  <RadixAccordion.Item value={title} className={styles.item}>
    <RadixAccordion.Header>
      <RadixAccordion.Trigger className={styles.trigger}>
        {title}
        <ChevronDown aria-hidden="true" />
      </RadixAccordion.Trigger>
    </RadixAccordion.Header>
    <RadixAccordion.Content className={styles.content}>
      <div className={styles.body}>{children}</div>
    </RadixAccordion.Content>
  </RadixAccordion.Item>
);
