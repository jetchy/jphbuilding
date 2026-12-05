/*
 * Client-side behaviour for ContactForm: validation messages and sending
 * through the sendEnquiry action. Runs on every [data-enquiry-form] on the page.
 */
import { actions, isInputError } from "astro:actions";
import { contact } from "$data/site";

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const SENDING_LABEL = "Sending…";
const SUCCESS_MESSAGE =
  "Thank you, your enquiry has been sent. We'll be in touch soon.";
const FAILURE_MESSAGE = `Sorry, your enquiry couldn't be sent. Please try again or call ${contact.phoneDisplay}.`;

const initEnquiryForm = (form: HTMLFormElement) => {
  const status = form.querySelector<HTMLElement>("[data-enquiry-status]");
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  const submitLabel = form.querySelector<HTMLElement>("[data-submit-label]");
  if (!status || !submit || !submitLabel) return;

  const defaultLabel = submitLabel.textContent ?? "";
  const fields = [
    ...form.querySelectorAll<Field>(
      "input[required], select[required], textarea[required]",
    ),
  ];

  // Our messages replace the browser's validation pop-ups.
  form.noValidate = true;

  const errorFor = (field: Field) =>
    document.getElementById(`${field.id}-error`);

  // Remember each field's default message so a server message can be undone.
  for (const field of fields) {
    const error = errorFor(field);
    if (error) error.dataset.defaultMessage = error.textContent?.trim();
  }

  const setFieldError = (field: Field, message?: string) => {
    const error = errorFor(field);
    if (!error) return;

    if (message) {
      error.textContent = message;
      error.hidden = false;
      field.setAttribute("aria-invalid", "true");
      field.setAttribute("aria-describedby", error.id);
    } else {
      error.hidden = true;
      field.removeAttribute("aria-invalid");
      field.removeAttribute("aria-describedby");
    }
  };

  const checkField = (field: Field) =>
    setFieldError(
      field,
      field.validity.valid
        ? undefined
        : errorFor(field)?.dataset.defaultMessage,
    );

  const showStatus = (state: "success" | "error", message: string) => {
    status.dataset.state = state;
    status.textContent = message;
  };

  const clearStatus = () => {
    delete status.dataset.state;
    status.textContent = "";
  };

  // Validation only kicks in after the first submit attempt, then updates
  // live as people correct each field.
  const recheck = (event: Event) => {
    if (form.dataset.submitted && fields.includes(event.target as Field)) {
      checkField(event.target as Field);
    }
  };
  form.addEventListener("input", recheck);
  form.addEventListener("change", recheck);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    form.dataset.submitted = "true";
    clearStatus();

    fields.forEach(checkField);
    const firstInvalid = fields.find((field) => !field.validity.valid);
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    submit.disabled = true;
    submit.setAttribute("aria-busy", "true");
    submitLabel.textContent = SENDING_LABEL;

    try {
      const { error } = await actions.sendEnquiry(new FormData(form));

      if (!error) {
        form.reset();
        delete form.dataset.submitted;
        fields.forEach((field) => setFieldError(field));
        showStatus("success", SUCCESS_MESSAGE);
        return;
      }

      if (isInputError(error)) {
        // The server disagreed with the browser: show its messages.
        const invalid = fields.filter((field) => {
          const message =
            error.fields[field.name as keyof typeof error.fields]?.[0];
          if (message) setFieldError(field, message);
          return Boolean(message);
        });
        invalid[0]?.focus();
        return;
      }

      showStatus("error", FAILURE_MESSAGE);
    } catch {
      showStatus("error", FAILURE_MESSAGE);
    } finally {
      submit.disabled = false;
      submit.removeAttribute("aria-busy");
      submitLabel.textContent = defaultLabel;
    }
  });
};

export const initEnquiryForms = () => {
  for (const form of document.querySelectorAll<HTMLFormElement>(
    "[data-enquiry-form]",
  )) {
    initEnquiryForm(form);
  }
};
