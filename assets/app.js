document.querySelector("[data-print]")?.addEventListener("click", () => {
  window.print();
});

document.querySelectorAll<HTMLFormElement>("form[data-confirm]").forEach((form) => {
  form.addEventListener("submit", (event) => {
    if (!window.confirm(form.dataset.confirm ?? "Continue?")) event.preventDefault();
  });
});

const saleType = document.querySelector<HTMLSelectElement>("#sale-type");
const memberSelect = document.querySelector<HTMLSelectElement>("#sale-type + label select");

if (saleType && memberSelect) {
  const updateMemberRequirement = () => {
    const requiresMember = saleType.value === "member";
    memberSelect.required = requiresMember;
    memberSelect.disabled = !requiresMember;
    if (!requiresMember) memberSelect.value = "";
  };
  saleType.addEventListener("change", updateMemberRequirement);
  updateMemberRequirement();
}
