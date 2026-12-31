"use client";

import { useState, useTransition, useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { tripSchema, TripSchema } from "@/lib/FormValidationSchema";
import { toDateTimeLocalValue } from "@/lib/date-input";
import { toast } from "sonner";
import { useActionState } from "react";
import { createTrip, getSmartDriverSuggestions, getSmartVehicleSuggestions } from "@/lib/actions/trip-management";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowRight, ArrowLeft, CheckCircle2, User, Truck, Route, Calendar, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { suggestionDateKey } from "@/lib/domain/trip-wizard-suggestions";
import { WizardSelectionField } from "@/components/admin/forms/wizard-selection-field";

interface TripCreationWizardProps {
  setOpen: (open: boolean) => void;
  onSuccess?: (tripId?: string) => void;
  prefillData?: {
    departure?: string;
    destination?: string;
  };
}

type DriverSuggestion = {
  id: string;
  name: string;
  email: string;
  licenseNumber: string;
  experienceYears: number;
  status: string;
  score: number;
  availabilityStatus: string;
  reasons: string[];
  overlappingTrips: any[];
  totalTrips: number;
};

type VehicleSuggestion = {
  id: string;
  plateNumber: string;
  brand: string;
  model: string;
  type: string;
  mileage: number | null;
  status: string;
  capacityWeight: number | null;
  capacityVolume: number | null;
  score: number;
  availabilityStatus: string;
  reasons: string[];
  overlappingTrips: any[];
  totalTrips: number;
};

const STEPS = [
  { id: 1, title: "Route & Dates", icon: Route },
  { id: 2, title: "Select Driver", icon: User },
  { id: 3, title: "Select Vehicle", icon: Truck },
  { id: 4, title: "Review", icon: CheckCircle2 },
];

export default function TripCreationWizard({ setOpen, onSuccess, prefillData }: TripCreationWizardProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<Partial<TripSchema>>({
    departure: prefillData?.departure || "",
    destination: prefillData?.destination || "",
    dateStart: new Date(),
    dateEnd: null,
  });
  const [drivers, setDrivers] = useState<DriverSuggestion[]>([]);
  const [vehicles, setVehicles] = useState<VehicleSuggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const form = useForm({
    resolver: zodResolver(tripSchema),
    defaultValues: {
      id: "",
      driverId: "",
      vehicleId: "",
      departure: prefillData?.departure || "",
      destination: prefillData?.destination || "",
      dateStart: new Date(),
      dateEnd: null,
      estimatedDuration: null,
      actualDuration: null,
      distance: null,
      totalCost: 0,
      notes: "",
    },
  });

  // Update form when prefillData changes
  useEffect(() => {
    if (prefillData?.departure) {
      form.setValue("departure", prefillData.departure);
    }
    if (prefillData?.destination) {
      form.setValue("destination", prefillData.destination);
    }
  }, [prefillData, form]);

  const [state, formAction] = useActionState(createTrip, {
    success: false,
    error: false,
    tripId: "",
  });

  const suggestionKey = suggestionDateKey(formData.dateStart, formData.dateEnd);

  // Refetch when entering driver/vehicle steps or when route dates change (B3).
  useEffect(() => {
    if (currentStep === 2 && suggestionKey) {
      loadDriverSuggestions();
    } else if (currentStep === 3 && suggestionKey) {
      loadVehicleSuggestions();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loaders read latest formData; key + step drive refetch
  }, [currentStep, suggestionKey]);

  // Handle form submission success
  useEffect(() => {
    if (state?.success === true) {
      toast.success("Trip created successfully!");
      setOpen(false);
      const tripId = "tripId" in state && typeof state.tripId === "string" ? state.tripId : undefined;
      if (onSuccess) {
        onSuccess(tripId);
      } else {
        router.refresh();
      }
    } else if (state?.error) {
      toast.error(state.error as string || "Failed to create trip");
    }
  }, [state, router, setOpen, onSuccess]);

  const loadDriverSuggestions = async () => {
    if (!formData.dateStart) return;
    
    setLoadingSuggestions(true);
    try {
      const suggestions = await getSmartDriverSuggestions(
        formData.dateStart,
        formData.dateEnd || null
      );
      setDrivers(suggestions as DriverSuggestion[]);
    } catch (error) {
      console.error("Error loading driver suggestions:", error);
      toast.error("Failed to load driver suggestions");
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const loadVehicleSuggestions = async () => {
    if (!formData.dateStart) return;
    
    setLoadingSuggestions(true);
    try {
      const suggestions = await getSmartVehicleSuggestions(
        formData.dateStart,
        formData.dateEnd || null
      );
      setVehicles(suggestions as VehicleSuggestion[]);
    } catch (error) {
      console.error("Error loading vehicle suggestions:", error);
      toast.error("Failed to load vehicle suggestions");
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const handleNext = async () => {
    if (currentStep === 1) {
      // Validate step 1
      const isValid = await form.trigger(["departure", "destination", "dateStart"]);
      if (!isValid) return;

      const values = form.getValues();
      if (values.dateEnd && values.dateStart && values.dateEnd < values.dateStart) {
        form.setError("dateEnd", { message: "End date must be after the start date" });
        return;
      }
      const nextDates = {
        departure: values.departure as string,
        destination: values.destination as string,
        dateStart: values.dateStart as Date,
        dateEnd: (values.dateEnd as Date | null) || null,
      };
      const nextKey = suggestionDateKey(nextDates.dateStart, nextDates.dateEnd);
      const datesChanged = nextKey !== suggestionKey;

      setFormData({
        ...formData,
        ...nextDates,
      });

      if (datesChanged) {
        setDrivers([]);
        setVehicles([]);
        form.setValue("driverId", "");
        form.setValue("vehicleId", "");
      }

      setCurrentStep(2);
    } else if (currentStep === 2) {
      // Validate step 2
      const isValid = await form.trigger("driverId");
      if (!isValid) return;
      setCurrentStep(3);
    } else if (currentStep === 3) {
      // Validate step 3
      const isValid = await form.trigger("vehicleId");
      if (!isValid) return;
      setCurrentStep(4);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const onCreateTrip = (values: TripSchema) => {
    if (values.dateEnd && values.dateStart && values.dateEnd < values.dateStart) {
      form.setError("dateEnd", { message: "End date must be after the start date" });
      setCurrentStep(1);
      return;
    }

    const tripData: TripSchema = {
      ...values,
      status: "PLANNED",
      totalCost: values.totalCost ?? 0,
      notes: values.notes?.trim() ? values.notes.trim() : null,
    };

    startTransition(() => {
      formAction(tripData);
    });
  };

  const selectedDriver = drivers.find((d) => d.id === form.watch("driverId"));
  const selectedVehicle = vehicles.find((v) => v.id === form.watch("vehicleId"));

  const stepTitle = STEPS.find((s) => s.id === currentStep)?.title ?? "Create trip";

  return (
    <div className="mx-auto w-full max-w-4xl">
      <p className="sr-only" aria-live="polite">
        Step {currentStep} of {STEPS.length}: {stepTitle}
      </p>
      <nav className="mb-10 px-4" aria-label="Trip creation progress">
        <ol className="relative flex items-center justify-between">
          <div className="absolute top-7 left-0 right-0 -z-10 h-1 rounded-full bg-muted" aria-hidden />
          
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            const isActive = currentStep === step.id;
            const isCompleted = currentStep > step.id;
            const isPending = currentStep < step.id;
            
            return (
              <li
                key={step.id}
                className="relative z-10 flex flex-1 list-none items-center"
                aria-current={isActive ? "step" : undefined}
              >
                <div className="flex flex-1 flex-col items-center">
                  {/* Step Circle */}
                  <div
                    className={cn(
                      "w-14 h-14 rounded-full flex items-center justify-center border-2 transition-all duration-300 shadow-sm",
                      isActive
                        ? "bg-primary text-primary-foreground border-primary shadow-md scale-110 ring-4 ring-primary/20"
                        : isCompleted
                        ? "bg-green-500 text-white border-green-500 shadow-sm"
                        : "border-border bg-background text-muted-foreground"
                    )}
                  >
                    {isCompleted ? (
                      <Check className="h-7 w-7 stroke-[3]" />
                    ) : (
                      <Icon className={cn(
                        "h-7 w-7",
                        isActive ? "text-primary-foreground" : "text-muted-foreground"
                      )} />
                    )}
                  </div>
                  
                  <p
                    className={cn(
                    "mt-3 text-sm font-semibold transition-colors",
                    isActive 
                      ? "text-primary" 
                      : isCompleted 
                      ? "text-green-600 dark:text-green-400"
                      : "text-muted-foreground"
                  )}
                  >
                    {step.title}
                  </p>
                  
                  <div
                    className={cn(
                    "mt-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : isCompleted
                      ? "bg-green-500/15 text-green-700 dark:text-green-300"
                      : "bg-muted text-muted-foreground"
                  )}
                  >
                    Step {step.id}
                  </div>
                </div>
                
                {index < STEPS.length - 1 && (
                  <div
                    className="absolute top-7 left-[calc(50%+28px)] right-[calc(-50%+28px)] -z-0 h-1"
                    aria-hidden
                  >
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        isCompleted ? "bg-green-500" : "bg-muted"
                      )}
                      style={{
                        width: isCompleted ? "100%" : "0%",
                      }}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onCreateTrip)} noValidate>
          {/* Step 1: Route & Dates */}
          {currentStep === 1 && (
            <Card>
              <CardHeader>
                <CardTitle>Route & Dates</CardTitle>
                <CardDescription>Enter the trip route and schedule</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="departure"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Departure *</FormLabel>
                        <FormControl>
                          <Input placeholder="City, Address..." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="destination"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Destination *</FormLabel>
                        <FormControl>
                          <Input placeholder="City, Address..." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="dateStart"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Start Date & Time *</FormLabel>
                        <FormControl>
                          <Input
                            type="datetime-local"
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={toDateTimeLocalValue(field.value)}
                            onChange={(e) => {
                              field.onChange(e.target.value ? new Date(e.target.value) : undefined);
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="dateEnd"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>End Date & Time (Optional)</FormLabel>
                        <FormControl>
                          <Input
                            type="datetime-local"
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={toDateTimeLocalValue(field.value)}
                            onChange={(e) => {
                              field.onChange(e.target.value ? new Date(e.target.value) : null);
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="estimatedDuration"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estimated Duration (minutes, optional)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="e.g., 120"
                          {...field}
                          value={(field.value as number | null) || ""}
                          onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="distance"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Distance (km, optional)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder="e.g., 250.5"
                          {...field}
                          value={(field.value as number | null) || ""}
                          onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
          )}

          {/* Step 2: Driver Selection */}
          {currentStep === 2 && (
            <Card>
              <CardHeader>
                <CardTitle>Select Driver</CardTitle>
                <CardDescription>Choose a driver for this trip. Suggestions are ranked by availability.</CardDescription>
              </CardHeader>
              <CardContent>
                {loadingSuggestions ? (
                  <div className="flex items-center justify-center p-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    <span className="ml-2 text-sm text-muted-foreground">Loading driver suggestions...</span>
                  </div>
                ) : drivers.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground">
                    <p className="text-sm">No drivers available for the selected dates.</p>
                  </div>
                ) : (
                  <FormField
                    control={form.control}
                    name="driverId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="sr-only">Select driver</FormLabel>
                        <FormControl>
                          <WizardSelectionField
                            name="trip-driver"
                            label="Select driver"
                            value={field.value}
                            onValueChange={field.onChange}
                            options={drivers.map((driver) => ({
                              id: driver.id,
                              content: (
                                <>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold">{driver.name}</span>
                                    {driver.availabilityStatus === "Available" ? (
                                      <Badge
                                        variant="secondary"
                                        className="border border-green-500/30 bg-green-500/10 text-green-800 dark:text-green-300"
                                      >
                                        Available
                                      </Badge>
                                    ) : null}
                                    {driver.availabilityStatus === "Unavailable" ? (
                                      <Badge variant="destructive">Unavailable</Badge>
                                    ) : null}
                                  </div>
                                  <p className="mt-1 text-sm text-muted-foreground">
                                    License: {driver.licenseNumber} • {driver.experienceYears} years experience
                                  </p>
                                  <div className="mt-2 flex flex-wrap gap-1">
                                    {driver.reasons.map((reason, idx) => (
                                      <Badge key={idx} variant="outline" className="text-xs">
                                        {reason}
                                      </Badge>
                                    ))}
                                  </div>
                                </>
                              ),
                            }))}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </CardContent>
            </Card>
          )}

          {/* Step 3: Vehicle Selection */}
          {currentStep === 3 && (
            <Card>
              <CardHeader>
                <CardTitle>Select Vehicle</CardTitle>
                <CardDescription>Choose a vehicle for this trip. Suggestions are ranked by availability.</CardDescription>
              </CardHeader>
              <CardContent>
                {loadingSuggestions ? (
                  <div className="flex items-center justify-center p-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    <span className="ml-2 text-sm text-muted-foreground">Loading vehicle suggestions...</span>
                  </div>
                ) : vehicles.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground">
                    <p className="text-sm">No vehicles available for the selected dates.</p>
                  </div>
                ) : (
                  <FormField
                    control={form.control}
                    name="vehicleId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="sr-only">Select vehicle</FormLabel>
                        <FormControl>
                          <WizardSelectionField
                            name="trip-vehicle"
                            label="Select vehicle"
                            value={field.value}
                            onValueChange={field.onChange}
                            options={vehicles.map((vehicle) => ({
                              id: vehicle.id,
                              content: (
                                <>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold">
                                      {vehicle.brand} {vehicle.model}
                                    </span>
                                    <Badge variant="outline">{vehicle.type}</Badge>
                                    {vehicle.availabilityStatus === "Available" ? (
                                      <Badge
                                        variant="secondary"
                                        className="border border-green-500/30 bg-green-500/10 text-green-800 dark:text-green-300"
                                      >
                                        Available
                                      </Badge>
                                    ) : null}
                                    {vehicle.availabilityStatus === "Unavailable" ? (
                                      <Badge variant="destructive">Unavailable</Badge>
                                    ) : null}
                                  </div>
                                  <p className="mt-1 text-sm text-muted-foreground">
                                    Plate: {vehicle.plateNumber}
                                    {vehicle.mileage != null ? ` • ${vehicle.mileage.toLocaleString()} km` : ""}
                                    {vehicle.capacityWeight != null
                                      ? ` • ${vehicle.capacityWeight} kg capacity`
                                      : ""}
                                  </p>
                                  <div className="mt-2 flex flex-wrap gap-1">
                                    {vehicle.reasons.map((reason, idx) => (
                                      <Badge key={idx} variant="outline" className="text-xs">
                                        {reason}
                                      </Badge>
                                    ))}
                                  </div>
                                </>
                              ),
                            }))}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </CardContent>
            </Card>
          )}

          {/* Step 4: Review */}
          {currentStep === 4 && (
            <Card>
              <CardHeader>
                <CardTitle>Review & Confirm</CardTitle>
                <CardDescription>Review all details before creating the trip</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Route Summary */}
                <div className="rounded-lg border bg-muted/40 p-4">
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <Route className="h-4 w-4" />
                    Route
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Departure</p>
                      <p className="font-medium">{form.watch("departure")}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Destination</p>
                      <p className="font-medium">{form.watch("destination")}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Start Date</p>
                      <p className="font-medium">
                        {form.watch("dateStart")
                          ? new Date(form.watch("dateStart") as Date).toLocaleString()
                          : "-"}
                      </p>
                    </div>
                    {(() => {
                      const dateEnd = form.watch("dateEnd");
                      if (!dateEnd) return null;
                      return (
                        <div>
                          <p className="text-sm text-muted-foreground">End Date</p>
                          <p className="font-medium">
                            {(() => {
                              try {
                                const date = dateEnd instanceof Date ? dateEnd : new Date(dateEnd as string | number | Date);
                                return date.toLocaleString();
                              } catch {
                                return "-";
                              }
                            })()}
                          </p>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Driver Summary */}
                {selectedDriver && (
                  <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-4">
                    <h3 className="font-semibold mb-3 flex items-center gap-2">
                      <User className="h-4 w-4" />
                      Driver
                    </h3>
                    <p className="font-medium">{selectedDriver.name}</p>
                    <p className="text-sm text-muted-foreground">
                      License: {selectedDriver.licenseNumber} • {selectedDriver.experienceYears} years experience
                    </p>
                  </div>
                )}

                {/* Vehicle Summary */}
                {selectedVehicle && (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4">
                    <h3 className="font-semibold mb-3 flex items-center gap-2">
                      <Truck className="h-4 w-4" />
                      Vehicle
                    </h3>
                    <p className="font-medium">
                      {selectedVehicle.brand} {selectedVehicle.model}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Plate: {selectedVehicle.plateNumber} • {selectedVehicle.type}
                      {selectedVehicle.mileage && ` • ${selectedVehicle.mileage.toLocaleString()} km`}
                    </p>
                  </div>
                )}

                {/* Additional Details */}
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes (Optional)</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Add any additional notes about this trip..."
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
          )}

          {/* Navigation Buttons */}
          <div className="flex justify-between mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={currentStep === 1 ? () => setOpen(false) : handleBack}
              disabled={isPending}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              {currentStep === 1 ? "Cancel" : "Back"}
            </Button>
            <div className="flex gap-2">
              {currentStep < 4 ? (
                <Button type="button" onClick={handleNext} disabled={isPending}>
                  Next
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              ) : (
                <Button type="submit" disabled={isPending}>
                  {isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Create Trip
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}

