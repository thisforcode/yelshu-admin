import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors,
} from '@dnd-kit/core';
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useTenant } from './TenantContext';
import { createEventFormTemplateService } from './services/EventFormTemplateService';
import FormFieldEditor from './components/FormFieldEditor';
import { FIELD_TYPES } from './types/formDefinition';

const newField = (id) => ({
  id: id || `field_${Date.now()}`,
  label: 'New field',
  type: 'text',
  required: false,
  columnSpan: 1,
});

function SortableFieldItem({ field, index, isSelected, onSelect, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: field.id });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
      className={`flex min-w-0 items-center gap-2 rounded-xl px-3 py-2.5 transition-all
        ${isSelected ? 'cursor-pointer border border-primary-200 bg-primary-50' : 'cursor-pointer border border-transparent hover:bg-slate-50'}
      `}
      onClick={() => onSelect(index)}
    >
      {/* Drag handle */}
      <button
        type="button"
        className="text-slate-300 hover:text-slate-500 cursor-grab touch-none flex-shrink-0"
        {...attributes}
        {...listeners}
        aria-label="Drag to reorder"
        onClick={(e) => e.stopPropagation()}
      >
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
          <path d="M7 4a1 1 0 011-1h4a1 1 0 110 2H8a1 1 0 01-1-1zM7 8a1 1 0 011-1h4a1 1 0 110 2H8a1 1 0 01-1-1zM7 12a1 1 0 011-1h4a1 1 0 110 2H8a1 1 0 01-1-1zM7 16a1 1 0 011-1h4a1 1 0 110 2H8a1 1 0 01-1-1z" />
        </svg>
      </button>

      {/* Field info */}
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium truncate ${isSelected ? 'text-primary-800' : 'text-slate-800'}`}>
          {field.label || field.id}
        </p>
        <p className="text-xs text-slate-400 truncate">
          {FIELD_TYPES.find((t) => t.value === field.type)?.label || field.type}
          {field.required && ' · Required'}
        </p>
      </div>

      {/* Delete */}
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onDelete(index); }}
        className="btn-icon text-slate-300 hover:text-red-500 hover:bg-red-50 flex-shrink-0 rounded-lg p-1.5"
        aria-label="Delete field"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>
    </div>
  );
}

export default function FormBuilder() {
  const { tenantId } = useTenant();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);
  const [editingNewTemplate, setEditingNewTemplate] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [fields, setFields] = useState([]);
  const [selectedFieldIndex, setSelectedFieldIndex] = useState(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const service = useMemo(() => tenantId ? createEventFormTemplateService(tenantId) : null, [tenantId]);

  const loadTemplates = useCallback(async () => {
    if (!service) return;
    try {
      setLoading(true);
      setTemplates(await service.getTemplates());
      setError('');
    } catch (err) { setError(err.message || 'Failed to load templates'); }
    finally { setLoading(false); }
  }, [service]);

  useEffect(() => { if (tenantId) loadTemplates(); }, [tenantId, loadTemplates]);

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId);
  const showFormPanel = selectedTemplateId != null || editingNewTemplate;

  useEffect(() => {
    if (selectedTemplate && !editingNewTemplate) {
      setTemplateName(selectedTemplate.name || '');
      setFields(Array.isArray(selectedTemplate.fields) ? selectedTemplate.fields.map((f) => ({ ...f })) : []);
      setSelectedFieldIndex(null);
      setDirty(false);
    }
  }, [selectedTemplateId, selectedTemplate, editingNewTemplate]);

  const selectedField = selectedFieldIndex != null && fields[selectedFieldIndex] ? fields[selectedFieldIndex] : null;

  const updateFieldAt = (index, updated) => {
    setFields((prev) => { const next = prev.slice(); next[index] = updated; return next; });
    setDirty(true);
  };

  const addField = () => {
    const id = `field_${Date.now()}`;
    setFields((prev) => [...prev, newField(id)]);
    setSelectedFieldIndex(fields.length);
    setDirty(true);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const oldIdx = fields.findIndex((f) => f.id === active.id);
    const newIdx = fields.findIndex((f) => f.id === over.id);
    if (oldIdx === -1 || newIdx === -1) return;
    setFields((prev) => arrayMove(prev, oldIdx, newIdx));
    setSelectedFieldIndex(newIdx);
    setDirty(true);
  };

  const handleSaveTemplate = async () => {
    if (!service) return;
    const name = templateName.trim() || 'Untitled template';
    setSaving(true); setError('');
    try {
      if (selectedTemplateId) {
        await service.updateTemplate(selectedTemplateId, { name, fields });
        setTemplates((prev) => prev.map((t) => t.id === selectedTemplateId ? { ...t, name, fields } : t));
      } else {
        const created = await service.createTemplate({ name, fields });
        setTemplates((prev) => [...prev, created]);
        setSelectedTemplateId(created.id); setEditingNewTemplate(false);
      }
      setDirty(false);
    } catch (err) { setError(err.message || 'Failed to save'); }
    finally { setSaving(false); }
  };

  const handleDuplicateTemplate = async () => {
    if (!selectedTemplate || !service) return;
    setSaving(true); setError('');
    try {
      const created = await service.createTemplate({ name: `${selectedTemplate.name} (copy)`, fields: (selectedTemplate.fields || []).map((f) => ({ ...f })) });
      setTemplates((prev) => [...prev, created]);
      setSelectedTemplateId(created.id); setDirty(false);
    } catch (err) { setError(err.message || 'Failed to duplicate'); }
    finally { setSaving(false); }
  };

  const handleDeleteTemplate = async () => {
    if (!selectedTemplateId || !service) return;
    if (!window.confirm('Delete this form template?')) return;
    setSaving(true); setError('');
    try {
      await service.deleteTemplate(selectedTemplateId);
      setTemplates((prev) => prev.filter((t) => t.id !== selectedTemplateId));
      setSelectedTemplateId(null); setDirty(false);
    } catch (err) { setError(err.message || 'Failed to delete'); }
    finally { setSaving(false); }
  };

  const handleSetDefault = async () => {
    if (!selectedTemplateId || !service) return;
    setSaving(true); setError('');
    try { await service.setDefaultTemplate(selectedTemplateId); await loadTemplates(); }
    catch (err) { setError(err.message || 'Failed to set default'); }
    finally { setSaving(false); }
  };

  return (
    <div className="w-full min-w-0 space-y-5">
      {/* Header */}
      <div className="min-w-0">
        <h1 className="page-title">Form Builder</h1>
        <p className="page-subtitle">Create custom form templates for event registrations</p>
      </div>

      {error && (
        <div className="alert-error">
          <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {/* 1 col mobile; lg: templates + editor; xl: + field properties side panel */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(220px,260px)_minmax(0,1fr)_minmax(260px,300px)]">
        {/* ── Col 1: Templates list ── */}
        <div className="card flex min-h-0 min-w-0 flex-col overflow-hidden lg:max-h-[min(32rem,70vh)] xl:max-h-[calc(100vh-12rem)]">
          <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Templates</h2>
            <button onClick={() => { setEditingNewTemplate(true); setSelectedTemplateId(null); setTemplateName('New template'); setFields([]); setSelectedFieldIndex(null); setDirty(true); }}
              className="btn-primary btn-sm w-full shrink-0 sm:w-auto">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              New
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="p-4 text-sm text-slate-400 text-center">Loading…</div>
            ) : templates.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400">
                <svg className="w-8 h-8 text-slate-300 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                No templates yet
              </div>
            ) : (
              <ul className="p-2 space-y-0.5">
                {templates.map((t) => {
                  const isActive = t.id === selectedTemplateId && !editingNewTemplate;
                  return (
                    <li key={t.id}>
                      <button
                        type="button"
                        onClick={() => { setSelectedTemplateId(t.id); setEditingNewTemplate(false); }}
                        className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-left transition-all
                          ${isActive ? 'bg-primary-50 text-primary-800' : 'hover:bg-slate-50 text-slate-700'}`}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{t.name || 'Untitled'}</p>
                          {t.isDefault && <span className="text-xs text-primary-500">Default</span>}
                        </div>
                        {isActive && (
                          <button type="button" onClick={(e) => { e.stopPropagation(); handleSetDefault(); }} title={t.isDefault ? 'Default template' : 'Set as default'}
                            className={`flex-shrink-0 transition-colors ${t.isDefault ? 'text-amber-400' : 'text-slate-300 hover:text-amber-400'}`}>
                            <svg className="w-4 h-4" fill={t.isDefault ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                            </svg>
                          </button>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Actions for selected template */}
          {selectedTemplate && !editingNewTemplate && (
            <div className="border-t border-slate-100 p-3 flex flex-col gap-1.5">
              <button onClick={handleDuplicateTemplate} disabled={saving} className="btn-secondary btn-sm w-full">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                Duplicate
              </button>
              <button onClick={handleDeleteTemplate} disabled={saving} className="btn-sm btn text-red-600 hover:bg-red-50 w-full">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Delete template
              </button>
            </div>
          )}
        </div>

        {/* ── Col 2: Fields editor ── */}
        <div className="card flex min-h-0 min-w-0 flex-col overflow-hidden lg:max-h-[min(36rem,75vh)] xl:max-h-[calc(100vh-12rem)]">
          {showFormPanel ? (
            <>
              {/* Template name + save */}
              <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-stretch sm:gap-3">
                <input
                  value={templateName}
                  onChange={(e) => { setTemplateName(e.target.value); setDirty(true); }}
                  placeholder="Template name"
                  className="input min-w-0 w-full flex-1"
                />
                <button
                  onClick={handleSaveTemplate}
                  disabled={saving || (!dirty && !editingNewTemplate)}
                  className="btn-primary w-full shrink-0 sm:w-auto"
                >
                  {saving ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Saving…
                    </>
                  ) : editingNewTemplate ? 'Create' : 'Save'}
                </button>
              </div>

              {/* Fields list */}
              <div className="flex-1 overflow-y-auto p-3">
                <p className="text-xs text-slate-400 mb-2 px-1">Drag fields to reorder</p>
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                  <SortableContext items={fields.map((f) => f.id)} strategy={verticalListSortingStrategy}>
                    <div className="space-y-1 min-h-[60px]">
                      {fields.length === 0 && (
                        <div className="flex flex-col items-center justify-center py-10 text-center text-sm text-slate-400">
                          <svg className="w-8 h-8 text-slate-300 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                          </svg>
                          No fields yet — add one below
                        </div>
                      )}
                      {fields.map((f, idx) => (
                        <SortableFieldItem
                          key={f.id}
                          field={f}
                          index={idx}
                          isSelected={selectedFieldIndex === idx}
                          onSelect={setSelectedFieldIndex}
                          onDelete={(i) => { setFields((prev) => prev.filter((_, j) => j !== i)); setSelectedFieldIndex(null); setDirty(true); }}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              </div>

              {/* Add field */}
              <div className="border-t border-slate-100 p-3">
                <button onClick={addField} className="btn-secondary btn-sm w-full">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Add Field
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-full py-16 text-center px-6">
              <svg className="w-12 h-12 text-slate-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <p className="text-sm text-slate-500 font-medium mb-1">No template selected</p>
              <p className="text-xs text-slate-400">Select a template from the left panel, or create a new one.</p>
            </div>
          )}
        </div>

        {/* ── Col 3: Field properties ── */}
        <div className="card min-h-0 min-w-0 overflow-y-auto lg:col-span-2 lg:max-h-[min(28rem,50vh)] xl:col-span-1 xl:max-h-[calc(100vh-12rem)]">
          <div className="border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Field Properties</h2>
          </div>
          <FormFieldEditor
            field={selectedField}
            onChange={(updated) => selectedFieldIndex != null && updateFieldAt(selectedFieldIndex, updated)}
          />
        </div>
      </div>
    </div>
  );
}
