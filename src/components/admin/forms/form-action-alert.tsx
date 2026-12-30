import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CheckCircle2, AlertCircle } from "lucide-react";

type FormActionAlertProps = {
  variant: "success" | "error";
  message: string;
};

export function FormActionAlert({ variant, message }: FormActionAlertProps) {
  return (
    <Alert variant={variant === "error" ? "destructive" : "default"}>
      {variant === "success" ? (
        <CheckCircle2 className="h-4 w-4" />
      ) : (
        <AlertCircle className="h-4 w-4" />
      )}
      <AlertTitle>{variant === "success" ? "Success" : "Error"}</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}